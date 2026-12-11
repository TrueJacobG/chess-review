import { describe, expect, it } from "vitest";
import type { GameReview, MoveReview } from "../analysis/types.ts";
import { game, moveOf } from "../testing/fixtures.ts";
import { puzzlesFrom } from "./puzzles.ts";

const FEN = "r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 2 3";

const reviewOf = (moves: MoveReview[]): GameReview => ({
  moves,
  accuracy: { white: 80, black: 80 },
});

const blunder = (overrides: Partial<MoveReview> = {}) =>
  moveOf({
    ply: 5,
    san: "Qe2",
    uci: "f3e2",
    fenBefore: FEN,
    bestUci: "f3f7",
    bestPv: ["f3f7"],
    classification: "blunder",
    winDrop: 60,
    ...overrides,
  });

describe("puzzlesFrom", () => {
  it("turns the player's blunders and mistakes into positions to solve", () => {
    const played = game({ uuid: "g1", playedAt: "2024-01-05T10:00:00.000Z" });
    const reviews = new Map([
      [
        "g1",
        reviewOf([
          blunder(),
          blunder({
            ply: 7,
            classification: "mistake",
            bestUci: "c4f7",
            bestPv: ["c4f7", "e8f7"],
          }),
          blunder({ ply: 9, classification: "inaccuracy" }),
        ]),
      ],
    ]);

    const puzzles = puzzlesFrom([played], reviews, "player");

    expect(puzzles).toEqual([
      {
        gameUuid: "g1",
        ply: 5,
        fen: FEN,
        playedSan: "Qe2",
        bestUci: "f3f7",
        classification: "blunder",
        opponent: "Opponent",
      },
      expect.objectContaining({
        ply: 7,
        classification: "mistake",
      }),
    ]);
  });

  it("leaves out the opponent's errors and moves without a known best move", () => {
    const reviews = new Map([
      [
        "g1",
        reviewOf([
          blunder({ color: "b", ply: 6 }),
          blunder({ bestUci: null, bestPv: [] }),
        ]),
      ],
    ]);

    expect(puzzlesFrom([game({ uuid: "g1" })], reviews, "player")).toEqual([]);
  });

  it("lists the newest games first and skips games without a review", () => {
    const old = game({ uuid: "old", playedAt: "2024-01-01T00:00:00.000Z" });
    const recent = game({ uuid: "new", playedAt: "2024-02-01T00:00:00.000Z" });
    const unreviewed = game({ uuid: "none", playedAt: "2024-03-01T00:00:00.000Z" });
    const reviews = new Map([
      ["old", reviewOf([blunder()])],
      ["new", reviewOf([blunder()])],
    ]);

    const puzzles = puzzlesFrom([old, recent, unreviewed], reviews, "player");

    expect(puzzles.map((puzzle) => puzzle.gameUuid)).toEqual(["new", "old"]);
  });

  it("skips games the player is not in", () => {
    const others = game({
      uuid: "g1",
      white: { username: "Someone", rating: 1500, result: "win" },
      black: { username: "Else", rating: 1500, result: "checkmated" },
    });

    expect(
      puzzlesFrom([others], new Map([["g1", reviewOf([blunder()])]]), "player"),
    ).toEqual([]);
  });
});
