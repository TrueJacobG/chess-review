import type { MoveReviewDto } from "../shared/api.ts";

type Score = MoveReviewDto["scoreAfter"];

export const formatScore = (score: Score): string => {
  if (score.kind === "mate") {
    if (score.value === 0) return "mate";
    return `${score.value > 0 ? "" : "-"}M${Math.abs(score.value)}`;
  }
  const pawns = (score.value / 100).toFixed(2);
  return score.value > 0 ? `+${pawns}` : pawns;
};

export const moverWin = (whiteWin: number, color: "w" | "b"): number =>
  Math.round(color === "w" ? whiteWin : 100 - whiteWin);

export const moveLabel = (move: MoveReviewDto): string => {
  const number = Math.ceil(move.ply / 2);
  return move.color === "w" ? `${number}. ${move.san}` : `${number}... ${move.san}`;
};
