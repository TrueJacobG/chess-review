import type { GameDetail, GameSummary, MoveReviewDto, Stats } from "../../shared/api.ts";

export const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const AFTER_E4 = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";
const AFTER_E5 = "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2";
const AFTER_QH5 = "rnbqkbnr/pppp1ppp/8/4p2Q/4P3/8/PPPP1PPP/RNB1KBNR b KQkq - 1 2";

export const summary = (overrides: Partial<GameSummary> = {}): GameSummary => ({
  uuid: "game-1",
  url: "https://www.chess.com/game/live/1",
  playedAt: "2026-12-01T10:00:00.000Z",
  timeClass: "rapid",
  timeControl: "600",
  rated: true,
  color: "w",
  result: "win",
  rating: 1500,
  opponent: "Rival",
  opponentRating: 1480,
  ratingChange: 8,
  opening: "Italian Game",
  accuracy: { mine: null, theirs: null },
  analyzed: false,
  analysis: null,
  ...overrides,
});

export const move = (overrides: Partial<MoveReviewDto> = {}): MoveReviewDto => ({
  ply: 1,
  color: "w",
  san: "e4",
  uci: "e2e4",
  fenBefore: START_FEN,
  fenAfter: AFTER_E4,
  clockSeconds: null,
  scoreBefore: { kind: "cp", value: 20 },
  scoreAfter: { kind: "cp", value: 25 },
  whiteWinBefore: 52,
  whiteWinAfter: 53,
  bestUci: "e2e4",
  bestPv: ["e2e4", "e7e5"],
  winDrop: 0,
  accuracy: 100,
  classification: "best",
  ...overrides,
});

export const reviewedMoves = (): MoveReviewDto[] => [
  move(),
  move({
    ply: 2,
    color: "b",
    san: "e5",
    uci: "e7e5",
    fenBefore: AFTER_E4,
    fenAfter: AFTER_E5,
    bestUci: "c7c5",
    bestPv: ["c7c5"],
    whiteWinBefore: 53,
    whiteWinAfter: 54,
    winDrop: -1,
    classification: "good",
  }),
  move({
    ply: 3,
    color: "w",
    san: "Qh5",
    uci: "d1h5",
    fenBefore: AFTER_E5,
    fenAfter: AFTER_QH5,
    scoreBefore: { kind: "cp", value: 30 },
    scoreAfter: { kind: "cp", value: -60 },
    whiteWinBefore: 54,
    whiteWinAfter: 32,
    bestUci: "g1f3",
    bestPv: ["g1f3", "b8c6"],
    winDrop: 22,
    accuracy: 40,
    classification: "mistake",
  }),
];

export const detail = (overrides: Partial<GameDetail> = {}): GameDetail => ({
  game: summary({ analyzed: true, accuracy: { mine: 70.5, theirs: 88 } }),
  review: {
    engine: "Stockfish 19",
    depth: 18,
    analyzedAt: "2026-12-09T20:00:00.000Z",
    accuracy: { white: 70.5, black: 88 },
    moves: reviewedMoves(),
  },
  analysis: null,
  line: reviewedMoves().map(({ ply, color, san, uci, fenBefore, fenAfter }) => ({
    ply,
    color,
    san,
    uci,
    fenBefore,
    fenAfter,
  })),
  depths: { quick: 12, deep: 18 },
  ...overrides,
});

export const stats = (overrides: Partial<Stats> = {}): Stats => ({
  totals: { games: 10, wins: 6, draws: 1, losses: 3, averageAccuracy: 77.5, analyzed: 4 },
  openings: [
    {
      color: "b",
      name: "French Defense",
      games: 5,
      wins: 3,
      draws: 0,
      losses: 2,
      averageAccuracy: 80.1,
    },
  ],
  phases: [
    { phase: "opening", moves: 40, winPointsLost: 90, averageLoss: 2.25, blunders: 1 },
    {
      phase: "middlegame",
      moves: 59,
      winPointsLost: 126,
      averageLoss: 2.14,
      blunders: 2,
    },
    { phase: "endgame", moves: 0, winPointsLost: 0, averageLoss: null, blunders: 0 },
  ],
  timeTrouble: {
    thresholdSeconds: 30,
    low: { moves: 10, errors: 2 },
    normal: { moves: 100, errors: 2 },
  },
  ratingTrend: [
    { playedAt: "2026-01-01T00:00:00.000Z", timeClass: "rapid", rating: 900 },
    { playedAt: "2026-02-01T00:00:00.000Z", timeClass: "rapid", rating: 950 },
    { playedAt: "2026-02-02T00:00:00.000Z", timeClass: "blitz", rating: 600 },
  ],
  ...overrides,
});
