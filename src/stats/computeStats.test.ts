import { describe, expect, it } from "vitest";
import type { Classification, Color, GameReview, MoveReview } from "../analysis/types.ts";
import type { Game } from "../chesscom/game.ts";
import { game } from "../testing/fixtures.ts";
import { computeStats } from "./computeStats.ts";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const ROOK_ENDING = "8/5pk1/8/8/8/8/4PPK1/R6r w - - 0 40";

const moveOf = (overrides: Partial<MoveReview> = {}): MoveReview => ({
  ply: 1,
  color: "w",
  san: "e4",
  uci: "e2e4",
  fenBefore: START,
  fenAfter: START,
  clockSeconds: null,
  scoreBefore: { kind: "cp", value: 0 },
  scoreAfter: { kind: "cp", value: 0 },
  whiteWinBefore: 50,
  whiteWinAfter: 50,
  bestUci: null,
  bestPv: [],
  winDrop: 0,
  accuracy: 100,
  classification: "best",
  ...overrides,
});

const reviewOf = (
  moves: MoveReview[],
  accuracy: GameReview["accuracy"] = { white: 90, black: 80 },
): GameReview => ({ moves, accuracy });

const opening = (slug: string) =>
  `[Event "x"]\n[ECOUrl "https://www.chess.com/openings/${slug}"]\n\n1. e4 e5`;

const played = (overrides: Partial<Game>) =>
  game({ pgn: opening("Scotch-Game"), ...overrides });

const stats = (games: Game[], reviews: [string, GameReview][] = []) =>
  computeStats({ username: "player", games, reviews: new Map(reviews) });

describe("totals", () => {
  it("counts results and averages accuracy over games that have it", () => {
    const games = [
      played({ uuid: "a", accuracies: { white: 80, black: 50 } }),
      played({ uuid: "b", accuracies: { white: 90, black: 50 } }),
      played({
        uuid: "c",
        white: { username: "Player", rating: 1500, result: "resigned" },
      }),
      played({
        uuid: "d",
        white: { username: "Player", rating: 1500, result: "agreed" },
      }),
    ];

    expect(stats(games).totals).toEqual({
      games: 4,
      wins: 2,
      draws: 1,
      losses: 1,
      averageAccuracy: 85,
      analyzed: 0,
    });
  });

  it("ignores games the player was not in", () => {
    expect(
      stats([game({ white: { username: "X", rating: 1, result: "win" } })]).totals.games,
    ).toBe(0);
  });
});

describe("openings", () => {
  it("groups by color and opening family, most played first", () => {
    const games = [
      played({ uuid: "a" }),
      played({ uuid: "b" }),
      played({ uuid: "c", pgn: opening("Sicilian-Defense-Open-Najdorf") }),
      played({
        uuid: "d",
        white: { username: "Opponent", rating: 1500, result: "win" },
        black: { username: "Player", rating: 1500, result: "resigned" },
      }),
    ];

    const { openings } = stats(games);

    expect(openings.map((o) => [o.color, o.name, o.games])).toEqual([
      ["w", "Scotch Game", 2],
      ["b", "Scotch Game", 1],
      ["w", "Sicilian Defense", 1],
    ]);
  });

  it("keeps only the ten most played", () => {
    const games = Array.from({ length: 12 }, (_, index) =>
      played({
        uuid: `g${index}`,
        pgn: opening(`${String.fromCharCode(65 + index)}-Game`),
      }),
    );

    expect(stats(games).openings).toHaveLength(10);
  });
});

describe("move statistics", () => {
  const onlyMine = (moves: MoveReview[]) => {
    const g = played({ uuid: "a" });
    return stats([g], [["a", reviewOf(moves)]]);
  };

  it("sums win points lost per phase from the player's moves only", () => {
    const result = onlyMine([
      moveOf({ ply: 1, winDrop: 4 }),
      moveOf({ ply: 2, color: "b", winDrop: 50, classification: "blunder" }),
      moveOf({ ply: 41, winDrop: 12, classification: "inaccuracy" }),
      moveOf({ ply: 61, winDrop: 31, classification: "blunder", fenBefore: ROOK_ENDING }),
      moveOf({ ply: 63, winDrop: -3, fenBefore: ROOK_ENDING }),
    ]);

    expect(result.phases).toEqual([
      { phase: "opening", moves: 1, winPointsLost: 4, averageLoss: 4, blunders: 0 },
      { phase: "middlegame", moves: 1, winPointsLost: 12, averageLoss: 12, blunders: 0 },
      { phase: "endgame", moves: 2, winPointsLost: 31, averageLoss: 15.5, blunders: 1 },
    ]);
    expect(result.totals.analyzed).toBe(1);
  });

  it("compares errors under time pressure with normal clock", () => {
    const withClock = (
      seconds: number | null,
      classification: Classification,
      color: Color = "w",
    ) => moveOf({ clockSeconds: seconds, classification, color });

    const result = onlyMine([
      withClock(10, "blunder"),
      withClock(29, "good"),
      withClock(30, "mistake"),
      withClock(120, "best"),
      withClock(null, "blunder"),
      withClock(5, "blunder", "b"),
    ]);

    expect(result.timeTrouble).toEqual({
      thresholdSeconds: 30,
      low: { moves: 2, errors: 1 },
      normal: { moves: 2, errors: 1 },
    });
  });

  it("reports empty move statistics before any analysis", () => {
    const result = stats([played({ uuid: "a" })]);

    expect(result.phases.every((p) => p.moves === 0 && p.averageLoss === null)).toBe(
      true,
    );
    expect(result.timeTrouble.low).toEqual({ moves: 0, errors: 0 });
  });
});

describe("rating trend", () => {
  it("lists the player's rating after each game, oldest first", () => {
    const games = [
      played({ uuid: "late", playedAt: "2024-02-01T00:00:00.000Z" }),
      played({
        uuid: "early",
        playedAt: "2024-01-01T00:00:00.000Z",
        white: { username: "Player", rating: 1400, result: "win" },
      }),
    ];

    expect(stats(games).ratingTrend.map((p) => p.rating)).toEqual([1400, 1500]);
  });
});
