import type { Score } from "../engine/types.ts";

export type Color = "w" | "b";

export type Classification = "best" | "good" | "inaccuracy" | "mistake" | "blunder";

export type ParsedMove = {
  ply: number;
  color: Color;
  san: string;
  uci: string;
  fenBefore: string;
  fenAfter: string;
  clockSeconds: number | null;
};

export type PositionAnalysis = {
  whiteWin: number;
  score: Score;
  bestUci: string | null;
  pv: string[];
};

export type MoveReview = ParsedMove & {
  scoreBefore: Score;
  scoreAfter: Score;
  whiteWinBefore: number;
  whiteWinAfter: number;
  bestUci: string | null;
  bestPv: string[];
  winDrop: number;
  accuracy: number;
  classification: Classification;
};

export type GameReview = {
  moves: MoveReview[];
  accuracy: { white: number | null; black: number | null };
};
