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

export const lineToSan = (fen: string, uciMoves: string[], limit = 6): string[] => {
  const board = new Chess(fen);
  const san: string[] = [];
  for (const uci of uciMoves.slice(0, limit)) {
    const played = tryMove(board, uci);
    if (!played) break;
    san.push(played.san);
  }
  return san;
};
