import { beforeEach, describe, expect, it } from "vitest";
import type { GameReview } from "../analysis/types.ts";
import { game } from "../testing/fixtures.ts";
import { createGameStore } from "./gameStore.ts";
import { openDb } from "./open.ts";
import { createReviewStore, type ReviewStore } from "./reviewStore.ts";

const analyzedAt = new Date("2026-12-09T20:00:00.000Z");

const review = (): GameReview => ({
  moves: [
    {
      ply: 1,
      color: "w",
      san: "e4",
      uci: "e2e4",
      fenBefore: "start",
      fenAfter: "after",
      clockSeconds: 598.7,
      scoreBefore: { kind: "cp", value: 20 },
      scoreAfter: { kind: "mate", value: -2 },
      whiteWinBefore: 51.2,
      whiteWinAfter: 0,
      bestUci: "d2d4",
      bestPv: ["d2d4", "d7d5"],
      winDrop: 51.2,
      accuracy: 3.5,
      classification: "blunder",
    },
  ],
  accuracy: { white: 3.5, black: null },
});

describe("review store", () => {
  let reviews: ReviewStore;

  beforeEach(async () => {
    const db = openDb(":memory:");
    await createGameStore(db).saveMonth("opponent", "2024-01", [game()], analyzedAt);
    reviews = createReviewStore(db);
  });

  it("round-trips a review with its engine settings", async () => {
    await reviews.saveReview(game().uuid, review(), {
      engine: "Stockfish 19",
      depth: 18,
      analyzedAt,
    });

    expect(await reviews.getReview(game().uuid)).toEqual({
      review: review(),
      engine: "Stockfish 19",
      depth: 18,
      analyzedAt,
    });
  });

  it("returns null for a game that was never analyzed", async () => {
    expect(await reviews.getReview(game().uuid)).toBeNull();
  });

  it("replaces the previous review when a game is analyzed again", async () => {
    await reviews.saveReview(game().uuid, review(), {
      engine: "Stockfish 18",
      depth: 12,
      analyzedAt,
    });
    const deeper = { ...review(), accuracy: { white: 80, black: 70 } };

    await reviews.saveReview(game().uuid, deeper, {
      engine: "Stockfish 19",
      depth: 18,
      analyzedAt,
    });

    expect(await reviews.getReview(game().uuid)).toMatchObject({
      review: { accuracy: { white: 80, black: 70 }, moves: review().moves },
      engine: "Stockfish 19",
      depth: 18,
    });
  });

  it("lists which games are analyzed and how deeply", async () => {
    await reviews.saveReview(game().uuid, review(), {
      engine: "Stockfish 19",
      depth: 18,
      analyzedAt,
    });

    expect(await reviews.reviewedGames()).toEqual(
      new Map([[game().uuid, { depth: 18, analyzedAt, accuracy: review().accuracy }]]),
    );
  });
});
