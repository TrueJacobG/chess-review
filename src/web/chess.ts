import { Chess } from "chess.js";

type Square = { from: string; to: string };

export const squaresOf = (uci: string): Square => ({
  from: uci.slice(0, 2),
  to: uci.slice(2, 4),
});

const tryMove = (board: Chess, uci: string) => {
  try {
    const promotion = uci.slice(4);
    return board.move(promotion ? { ...squaresOf(uci), promotion } : squaresOf(uci));
  } catch {
    return null;
  }
};

export const sideToMove = (fen: string | undefined): "w" | "b" | null =>
  fen?.split(" ")[1] === "b" ? "b" : fen ? "w" : null;

export const fenAfterSan = (sanMoves: string[]): string => {
  const board = new Chess();
  for (const san of sanMoves) {
    try {
      board.move(san);
    } catch {
      break;
    }
  }
  return board.fen();
};

export type LineStep = { san: string; uci: string; fenAfter: string };

export const playLine = (fen: string, uciMoves: string[]): LineStep[] => {
  const board = new Chess(fen);
  const steps: LineStep[] = [];
  for (const uci of uciMoves) {
    const played = tryMove(board, uci);
    if (!played) break;
    steps.push({ san: played.san, uci, fenAfter: board.fen() });
  }
  return steps;
};

export const lineToSan = (fen: string, uciMoves: string[], limit = 6): string[] =>
  playLine(fen, uciMoves.slice(0, limit)).map((step) => step.san);
