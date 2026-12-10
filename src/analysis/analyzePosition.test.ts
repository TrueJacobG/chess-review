import { describe, expect, it } from "vitest";
import type { Engine, PositionEval } from "../engine/types.ts";
import { err, ok } from "../result.ts";
import { analyzePosition } from "./analyzePosition.ts";

const afterE4 = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";
const mated = "rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3";

const engineReturning = (evaluation: PositionEval) => {
  const asked: [string, number | undefined][] = [];
  const engine: Engine = {
    name: "Fake 1",
    analyze: async (fen, depth) => {
      asked.push([fen, depth]);
      return ok(evaluation);
    },
    close: () => {},
  };
  return { engine, asked };
};

const blackBetter: PositionEval = {
  lines: [
    { multipv: 1, depth: 14, score: { kind: "cp", value: 80 }, pv: ["c7c5", "g1f3"] },
  ],
};

describe("analyzePosition", () => {
  it("returns the best move and white's view of the score at the given depth", async () => {
    const { engine, asked } = engineReturning(blackBetter);

    const result = await analyzePosition(engine, afterE4, 14);

    expect(asked).toEqual([[afterE4, 14]]);
    expect(result.ok && result.value).toMatchObject({
      score: { kind: "cp", value: -80 },
      bestUci: "c7c5",
      pv: ["c7c5", "g1f3"],
    });
    expect(result.ok && result.value.whiteWin).toBeLessThan(50);
  });

  it("scores a checkmate without asking the engine", async () => {
    const { engine, asked } = engineReturning(blackBetter);

    const result = await analyzePosition(engine, mated, 14);

    expect(asked).toEqual([]);
    expect(result.ok && result.value).toMatchObject({ whiteWin: 0, bestUci: null });
  });

  it("rejects an invalid FEN", async () => {
    const { engine, asked } = engineReturning(blackBetter);

    const result = await analyzePosition(engine, "not a fen", 14);

    expect(result).toEqual(err("invalid-fen"));
    expect(asked).toEqual([]);
  });

  it("passes engine failures through", async () => {
    const engine: Engine = {
      name: "Fake 1",
      analyze: async () => err("engine-crashed"),
      close: () => {},
    };

    expect(await analyzePosition(engine, afterE4, 14)).toEqual(err("engine-crashed"));
  });
});
