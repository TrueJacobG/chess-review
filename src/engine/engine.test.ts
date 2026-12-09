import { describe, expect, it } from "vitest";
import { fakeStockfish, scriptedTransport } from "../testing/fakeStockfish.ts";
import { createEngine } from "./engine.ts";

const options = { threads: 4, hashMb: 256, multiPv: 2, depth: 18 };
const fenA = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const fenB = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";

describe("createEngine", () => {
  it("configures the engine and waits until it is ready", async () => {
    const { transport, sent } = scriptedTransport(fakeStockfish());

    const result = await createEngine(transport, options);

    expect(result.ok && result.value.name).toBe("Stockfish 19");
    expect(sent).toEqual([
      "uci",
      "setoption name Threads value 4",
      "setoption name Hash value 256",
      "setoption name MultiPV value 2",
      "isready",
    ]);
  });

  it("reports a missing binary", async () => {
    const { transport, crash } = scriptedTransport(() => {});

    const pending = createEngine(transport, options);
    crash("not-found");

    expect(await pending).toEqual({ ok: false, error: "not-found" });
  });

  it("returns the deepest line for each multipv, best first", async () => {
    const { transport, sent } = scriptedTransport(
      fakeStockfish({
        [fenA]: [
          "info depth 17 multipv 1 score cp 20 pv e2e4 e7e5",
          "info depth 18 multipv 2 score cp 10 pv d2d4 d7d5",
          "info depth 18 multipv 1 score cp 24 pv e2e4 c7c5",
        ],
      }),
    );
    const engine = await createEngine(transport, options);
    if (!engine.ok) throw new Error("engine did not start");

    const result = await engine.value.analyze(fenA);

    expect(result).toEqual({
      ok: true,
      value: {
        lines: [
          {
            multipv: 1,
            depth: 18,
            score: { kind: "cp", value: 24 },
            pv: ["e2e4", "c7c5"],
          },
          {
            multipv: 2,
            depth: 18,
            score: { kind: "cp", value: 10 },
            pv: ["d2d4", "d7d5"],
          },
        ],
      },
    });
    expect(sent.slice(-2)).toEqual([`position fen ${fenA}`, "go depth 18"]);
  });

  it("runs overlapping requests one after another", async () => {
    const { transport, sent } = scriptedTransport(fakeStockfish());
    const engine = await createEngine(transport, options);
    if (!engine.ok) throw new Error("engine did not start");

    const results = await Promise.all([
      engine.value.analyze(fenA),
      engine.value.analyze(fenB),
    ]);

    expect(results.every((result) => result.ok)).toBe(true);
    expect(sent.slice(5)).toEqual([
      `position fen ${fenA}`,
      "go depth 18",
      `position fen ${fenB}`,
      "go depth 18",
    ]);
  });

  it("searches to a different depth when asked", async () => {
    const { transport, sent } = scriptedTransport(fakeStockfish());
    const engine = await createEngine(transport, options);
    if (!engine.ok) throw new Error("engine did not start");

    await engine.value.analyze(fenA, 12);

    expect(sent.at(-1)).toBe("go depth 12");
  });

  it("returns no lines when the position has no legal moves", async () => {
    const { transport } = scriptedTransport((command, emit) => {
      if (command === "uci") emit("uciok");
      if (command === "isready") emit("readyok");
      if (command.startsWith("go depth")) emit("bestmove (none)");
    });
    const engine = await createEngine(transport, options);
    if (!engine.ok) throw new Error("engine did not start");

    expect(await engine.value.analyze(fenA)).toEqual({ ok: true, value: { lines: [] } });
  });

  it("fails the running request when the engine dies", async () => {
    const { transport, crash } = scriptedTransport((command, emit) => {
      if (command === "uci") emit("uciok");
      if (command === "isready") emit("readyok");
    });
    const engine = await createEngine(transport, options);
    if (!engine.ok) throw new Error("engine did not start");

    const pending = engine.value.analyze(fenA);
    await Promise.resolve();
    crash("exited");

    expect(await pending).toEqual({ ok: false, error: "engine-crashed" });
  });

  it("closes the transport", async () => {
    const { transport, isClosed } = scriptedTransport(fakeStockfish());
    const engine = await createEngine(transport, options);
    if (!engine.ok) throw new Error("engine did not start");

    engine.value.close();

    expect(isClosed()).toBe(true);
  });
});
