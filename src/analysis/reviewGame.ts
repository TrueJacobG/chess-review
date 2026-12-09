import { gameAccuracy, moveAccuracy } from "./accuracy.ts";
import { classifyMove } from "./classify.ts";
import type {
  Color,
  GameReview,
  MoveReview,
  ParsedMove,
  PositionAnalysis,
} from "./types.ts";

const moverWin = (whiteWin: number, color: Color) =>
  color === "w" ? whiteWin : 100 - whiteWin;

const reviewMove = (
  move: ParsedMove,
  before: PositionAnalysis,
  after: PositionAnalysis,
): MoveReview => {
  const winDrop =
    moverWin(before.whiteWin, move.color) - moverWin(after.whiteWin, move.color);
  return {
    ...move,
    scoreBefore: before.score,
    scoreAfter: after.score,
    whiteWinBefore: before.whiteWin,
    whiteWinAfter: after.whiteWin,
    bestUci: before.bestUci,
    bestPv: before.pv,
    winDrop,
    accuracy: moveAccuracy(winDrop),
    classification: classifyMove({ winDrop, isBest: move.uci === before.bestUci }),
  };
};

const sideAccuracy = (moves: MoveReview[], color: Color) =>
  gameAccuracy(moves.filter((move) => move.color === color).map((move) => move.accuracy));

export const reviewGame = (
  moves: ParsedMove[],
  analyses: PositionAnalysis[],
): GameReview => {
  const reviewed = moves.flatMap((move, index) => {
    const before = analyses[index];
    const after = analyses[index + 1];
    return before && after ? [reviewMove(move, before, after)] : [];
  });
  return {
    moves: reviewed,
    accuracy: { white: sideAccuracy(reviewed, "w"), black: sideAccuracy(reviewed, "b") },
  };
};
