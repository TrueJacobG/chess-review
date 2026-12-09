import { describe, expect, it } from "vitest";
import type { Engine, EngineError, PositionEval } from "../engine/types.ts";
import { err, ok } from "../result.ts";
import { game } from "../testing/fixtures.ts";
import { analyzeGame } from "./analyzeGame.ts";

const scholarsMate = '[Event "x"]\n\n1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0';
const afterE4 = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";

const evenEval = (): PositionEval => ({
  lines: [{ multipv: 1, depth: 18, score: { kind: "cp", value: 0 }, pv: ["e2e4"] }],
});

const fakeEngine = (
  overrides: Record<string, PositionEval> = {},
  failure?: EngineError,
) => {
  const asked: string[] = [];
  const depths: (number | undefined)[] = [];
  const engine: Engine = {
    name: "Fake 1",
    analyze: async (fen, depth) => {
      asked.push(fen);
      depths.push(depth);
      if (failure) return err(failure);
      return ok(overrides[fen] ?? evenEval());
    },
    close: () => {},
  };
  return { engine, asked, depths };
};

describe("analyzeGame", () => {
  it("reports each position's white win chance and searches at the given depth", async () => {
    const { engine, depths } = fakeEngine();
    const progress: [number, number, number][] = [];

    await analyzeGame(
      engine,
      game({ pgn: scholarsMate }),
      (done, total, whiteWin) => progress.push([done, total, whiteWin]),
      12,
    );

    expect(progress).toHaveLength(8);
    expect(progress[0]).toEqual([1, 8, 50]);
    expect(progress.at(-1)).toEqual([8, 8, 100]);
    expect(new Set(depths)).toEqual(new Set([12]));
  });

  it("asks the engine once per position except a finished game", async () => {
    const { engine, asked } = fakeEngine();

    const result = await analyzeGame(engine, game({ pgn: scholarsMate }));

    expect(asked).toHaveLength(7);
    expect(result.ok && result.value.moves).toHaveLength(7);
  });

  it("scores a checkmate without the engine", async () => {
    const { engine } = fakeEngine();

    const result = await analyzeGame(engine, game({ pgn: scholarsMate }));

    expect(result.ok && result.value.moves.at(-1)).toMatchObject({
      whiteWinAfter: 100,
      scoreAfter: { kind: "mate", value: 0 },
    });
  });

  it("turns the engine's side-to-move score into white's point of view", async () => {
    const { engine } = fakeEngine({
      [afterE4]: {
        lines: [
          { multipv: 1, depth: 18, score: { kind: "cp", value: 300 }, pv: ["e7e5"] },
        ],
      },
    });

    const result = await analyzeGame(engine, game({ pgn: scholarsMate }));

    const first = result.ok ? result.value.moves[0] : undefined;
    expect(first?.whiteWinAfter).toBeLessThan(50);
    expect(first?.scoreAfter).toEqual({ kind: "cp", value: -300 });
  });

  it("reports progress after each position", async () => {
    const { engine } = fakeEngine();
    const progress: [number, number][] = [];

    await analyzeGame(engine, game({ pgn: scholarsMate }), (done, total) =>
      progress.push([done, total]),
    );

    expect(progress.at(0)).toEqual([1, 8]);
    expect(progress.at(-1)).toEqual([8, 8]);
  });

  it("rejects a game it cannot read before using the engine", async () => {
    const { engine, asked } = fakeEngine();

    const result = await analyzeGame(engine, game({ pgn: "garbage" }));

    expect(result).toEqual({ ok: false, error: "invalid-pgn" });
    expect(asked).toEqual([]);
  });

  it("passes engine failures on", async () => {
    const { engine } = fakeEngine({}, "engine-crashed");

    const result = await analyzeGame(engine, game({ pgn: scholarsMate }));

    expect(result).toEqual({ ok: false, error: "engine-crashed" });
  });
});
