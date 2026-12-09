import { describe, expect, it } from "vitest";
import { game } from "../testing/fixtures.ts";
import { colorOf, countClassifications } from "./summary.ts";
import type { Classification, Color, MoveReview } from "./types.ts";

const move = (color: Color, classification: Classification): MoveReview => ({
  ply: 1,
  color,
  san: "e4",
  uci: "e2e4",
  fenBefore: "a",
  fenAfter: "b",
  clockSeconds: null,
  scoreBefore: { kind: "cp", value: 0 },
  scoreAfter: { kind: "cp", value: 0 },
  whiteWinBefore: 50,
  whiteWinAfter: 50,
  bestUci: null,
  bestPv: [],
  winDrop: 0,
  accuracy: 100,
  classification,
});

describe("countClassifications", () => {
  it("counts one side's moves by rating", () => {
    const moves = [
      move("w", "best"),
      move("w", "blunder"),
      move("w", "blunder"),
      move("b", "mistake"),
    ];

    expect(countClassifications(moves, "w")).toEqual({
      best: 1,
      good: 0,
      inaccuracy: 0,
      mistake: 0,
      blunder: 2,
    });
  });
});

describe("colorOf", () => {
  it("finds the side a player had, ignoring case", () => {
    expect(colorOf(game(), "PLAYER")).toBe("w");
    expect(colorOf(game(), "opponent")).toBe("b");
  });

  it("returns null for someone who did not play", () => {
    expect(colorOf(game(), "stranger")).toBeNull();
  });
});
