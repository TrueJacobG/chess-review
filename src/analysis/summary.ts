import type { Game } from "../chesscom/game.ts";
import type { Classification, Color, MoveReview } from "./types.ts";

export type ClassificationCounts = Record<Classification, number>;

export const countClassifications = (
  moves: MoveReview[],
  color: Color,
): ClassificationCounts => {
  const counts: ClassificationCounts = {
    best: 0,
    good: 0,
    inaccuracy: 0,
    mistake: 0,
    blunder: 0,
  };
  for (const move of moves) {
    if (move.color === color) counts[move.classification] += 1;
  }
  return counts;
};

export const colorOf = (game: Game, username: string): Color | null => {
  const key = username.toLowerCase();
  if (game.white.username.toLowerCase() === key) return "w";
  if (game.black.username.toLowerCase() === key) return "b";
  return null;
};
