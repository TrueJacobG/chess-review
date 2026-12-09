import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { createEngine } from "./engine.ts";
import { spawnTransport } from "./spawnTransport.ts";

const options = { threads: 1, hashMb: 16, multiPv: 1, depth: 10 };
const hasStockfish = spawnSync("stockfish", { input: "quit\n" }).error === undefined;

describe("spawned engine", () => {
  it("reports a binary that does not exist", async () => {
    const result = await createEngine(
      spawnTransport("no-such-engine-binary-xyz"),
      options,
    );

    expect(result).toEqual({ ok: false, error: "not-found" });
  });

  it.skipIf(!hasStockfish)("finds a mate in one with real Stockfish", async () => {
    const engine = await createEngine(spawnTransport("stockfish"), options);
    if (!engine.ok) throw new Error("stockfish did not start");

    const result = await engine.value.analyze("6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1");
    engine.value.close();

    expect(result.ok && result.value.lines[0]).toMatchObject({
      score: { kind: "mate", value: 1 },
      pv: ["a1a8"],
    });
  });
});
