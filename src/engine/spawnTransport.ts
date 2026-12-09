import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import type { ExitReason, Transport } from "./types.ts";

export const spawnTransport = (path: string): Transport => {
  const child = spawn(path, [], { stdio: ["pipe", "pipe", "ignore"] });
  let exited = false;
  let exitHandler: (reason: ExitReason) => void = () => {};

  child.stdin.on("error", () => {});
  child.on("error", (error) => {
    exited = true;
    const missing = "code" in error && error.code === "ENOENT";
    exitHandler(missing ? "not-found" : "exited");
  });
  child.on("exit", () => {
    exited = true;
    exitHandler("exited");
  });

  return {
    send: (line) => {
      if (!exited) child.stdin.write(`${line}\n`);
    },
    onLine: (handler) => {
      createInterface({ input: child.stdout }).on("line", handler);
    },
    onExit: (handler) => {
      exitHandler = handler;
    },
    close: () => {
      child.kill();
    },
  };
};
