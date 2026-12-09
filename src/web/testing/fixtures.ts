import type { GameDetail, GameSummary, MoveReviewDto } from "../../shared/api.ts";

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
  accuracy: { mine: null, theirs: null },
  analyzed: false,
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
  ...overrides,
});
