import { describe, expect, it } from "vitest";
import { reviewGame } from "./reviewGame.ts";
import type { ParsedMove, PositionAnalysis } from "./types.ts";

const move = (
  ply: number,
  uci: string,
  clockSeconds: number | null = null,
): ParsedMove => ({
  ply,
  color: ply % 2 === 1 ? "w" : "b",
  san: `san${ply}`,
  uci,
  fenBefore: `before${ply}`,
  fenAfter: `after${ply}`,
  clockSeconds,
});

const position = (whiteWin: number, bestUci: string | null): PositionAnalysis => ({
  whiteWin,
  score: { kind: "cp", value: Math.round((whiteWin - 50) * 10) },
  bestUci,
  pv: bestUci ? [bestUci] : [],
});

const moves = [move(1, "e2e4", 598.5), move(2, "e7e5"), move(3, "d1h5")];
const analyses = [
  position(50, "e2e4"),
  position(52, "e7e5"),
  position(30, "g1f3"),
  position(5, "e5e4"),
];

describe("reviewGame", () => {
  it("rates the engine's own move best", () => {
    const review = reviewGame(moves, analyses);

    expect(review.moves[0]).toMatchObject({
      ply: 1,
      color: "w",
      classification: "best",
      winDrop: -2,
      accuracy: 100,
      clockSeconds: 598.5,
      bestUci: "e2e4",
    });
  });

  it("measures a drop from the mover's side of the board", () => {
    const review = reviewGame(moves, analyses);

    expect(review.moves[1]).toMatchObject({
      color: "b",
      whiteWinBefore: 52,
      whiteWinAfter: 30,
      winDrop: -22,
      classification: "best",
    });
  });

  it("classifies a costly move and keeps the line it missed", () => {
    const review = reviewGame(moves, analyses);

    expect(review.moves[2]).toMatchObject({
      classification: "mistake",
      winDrop: 25,
      bestUci: "g1f3",
      bestPv: ["g1f3"],
      scoreBefore: { kind: "cp", value: -200 },
      scoreAfter: { kind: "cp", value: -450 },
    });
  });

  it("averages accuracy separately for each side", () => {
    const review = reviewGame(moves, analyses);

    expect(review.accuracy.black).toBeCloseTo(100, 6);
    expect(review.accuracy.white).toBeGreaterThan(0);
    expect(review.accuracy.white ?? 100).toBeLessThan(100);
  });

  it("has no accuracy for a side that never moved", () => {
    const review = reviewGame(
      [move(1, "e2e4")],
      [position(50, "e2e4"), position(50, null)],
    );

    expect(review.accuracy).toEqual({ white: 100, black: null });
  });

  it("returns an empty review for a game without moves", () => {
    expect(reviewGame([], [position(50, null)])).toEqual({
      moves: [],
      accuracy: { white: null, black: null },
    });
  });
});
