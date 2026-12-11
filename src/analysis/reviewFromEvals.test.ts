import { describe, expect, it } from "vitest";
import type { EngineLineDto } from "../shared/api.ts";
import { reviewFromEvals } from "./reviewFromEvals.ts";

const pgn = '[Event "x"]\n\n1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0';
const even = (best: string): EngineLineDto => ({
  score: { kind: "cp", value: 0 },
  pv: [best],
});
const bests = ["e2e4", "e7e5", "d1h5", "b8c6", "f1c4", "g8f6", "h5f7"];
const evals = (): (EngineLineDto | null)[] => [...bests.map(even), null];

describe("reviewFromEvals", () => {
  it("builds the same kind of review the server engine would", () => {
    const result = reviewFromEvals(pgn, evals());

    expect(result.ok).toBe(true);
    const moves = result.ok ? result.value.moves : [];
    expect(moves.map((move) => move.san)).toEqual([
      "e4",
      "e5",
      "Qh5",
      "Nc6",
      "Bc4",
      "Nf6",
      "Qxf7#",
    ]);
    expect(moves[6]).toMatchObject({
      whiteWinAfter: 100,
      scoreAfter: { kind: "mate", value: 0 },
    });
  });

  it("turns a side-to-move score into white's view", () => {
    const blackWinning: EngineLineDto = {
      score: { kind: "cp", value: 300 },
      pv: ["e7e5"],
    };
    const positions = evals().with(1, blackWinning);

    const result = reviewFromEvals(pgn, positions);

    expect(result.ok && result.value.moves[0]?.scoreAfter).toEqual({
      kind: "cp",
      value: -300,
    });
  });

  it("ignores what the client sent for a finished position", () => {
    const lying: EngineLineDto = { score: { kind: "cp", value: 900 }, pv: [] };

    const result = reviewFromEvals(pgn, evals().with(7, lying));

    expect(result.ok && result.value.moves[6]?.whiteWinAfter).toBe(100);
  });

  it("rejects a position count that does not match the game", () => {
    expect(reviewFromEvals(pgn, evals().slice(1))).toEqual({
      ok: false,
      error: "invalid-review",
    });
  });

  it("rejects a missing eval for a position that is still in play", () => {
    expect(reviewFromEvals(pgn, evals().with(2, null))).toEqual({
      ok: false,
      error: "invalid-review",
    });
  });

  it("rejects a best move that is illegal in its position", () => {
    expect(reviewFromEvals(pgn, evals().with(0, even("e7e5")))).toEqual({
      ok: false,
      error: "invalid-review",
    });
  });

  it("rejects a game it cannot parse", () => {
    expect(reviewFromEvals("not a game", evals())).toEqual({
      ok: false,
      error: "invalid-pgn",
    });
  });
});
