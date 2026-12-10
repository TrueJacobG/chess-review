import { describe, expect, it } from "vitest";
import { engineSetup } from "./browserEngine.ts";
import { workerTransport } from "./workerTransport.ts";

const fakeWorker = () => {
  const posted: unknown[] = [];
  let onMessage: (event: MessageEvent) => void = () => {};
  let onError: () => void = () => {};
  let terminated = false;
  return {
    worker: {
      postMessage: (message: unknown) => posted.push(message),
      addEventListener: (type: string, handler: (event: MessageEvent) => void) => {
        if (type === "message") onMessage = handler;
        else onError = () => handler(new MessageEvent("error"));
      },
      terminate: () => {
        terminated = true;
      },
    },
    posted,
    say: (data: unknown) => onMessage(new MessageEvent("message", { data })),
    fail: () => onError(),
    isTerminated: () => terminated,
  };
};

describe("worker transport", () => {
  it("asks the engine to report its download progress, then relays UCI both ways", () => {
    const fake = fakeWorker();
    const lines: string[] = [];
    const transport = workerTransport(fake.worker);
    transport.onLine((line) => lines.push(line));

    transport.send("uci");
    fake.say("id name Stockfish 19\nuciok");

    expect(fake.posted).toEqual([
      "setoption name CanOutputEngineDownloadProgress",
      "uci",
    ]);
    expect(lines).toEqual(["id name Stockfish 19", "uciok"]);
  });

  it("reports a worker that fails before it speaks as a missing engine", () => {
    const fake = fakeWorker();
    const exits: string[] = [];
    workerTransport(fake.worker).onExit((reason) => exits.push(reason));

    fake.fail();

    expect(exits).toEqual(["not-found"]);
  });

  it("reports a worker that fails after it spoke as a crash", () => {
    const fake = fakeWorker();
    const exits: string[] = [];
    workerTransport(fake.worker).onExit((reason) => exits.push(reason));

    fake.say("uciok");
    fake.fail();

    expect(exits).toEqual(["exited"]);
  });

  it("terminates the worker on close", () => {
    const fake = fakeWorker();

    workerTransport(fake.worker).close();

    expect(fake.isTerminated()).toBe(true);
  });
});

describe("engine setup", () => {
  it("uses the threaded engine with a core to spare when the page is isolated", () => {
    expect(engineSetup({ isolated: true, sharedMemory: true, cores: 8 })).toEqual({
      url: "/engine/stockfish-19.js",
      threads: 7,
    });
  });

  it("falls back to the lite single-threaded engine without isolation", () => {
    expect(engineSetup({ isolated: false, sharedMemory: true, cores: 8 })).toEqual({
      url: "/engine/stockfish-19-lite-single.js",
      threads: 1,
    });
  });

  it("keeps one thread on a single-core machine", () => {
    expect(engineSetup({ isolated: true, sharedMemory: true, cores: 1 }).threads).toBe(1);
  });
});
