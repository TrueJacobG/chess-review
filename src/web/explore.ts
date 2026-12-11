import { Chess } from "chess.js";
import { squaresOf } from "./chess.ts";

export type ExploreMove = { san: string; uci: string; fenAfter: string };

export type Explore = { startFen: string; moves: ExploreMove[] };

export type Outcome = "checkmate" | "draw";

export const currentFen = (explore: Explore): string =>
  explore.moves.at(-1)?.fenAfter ?? explore.startFen;

const play = (fen: string, uci: string) => {
  const board = new Chess(fen);
  const squares = squaresOf(uci);
  const promotion = uci.slice(4) || "q";
  for (const move of [{ ...squares, promotion }, squares]) {
    try {
      const played = board.move(move);
      return { san: played.san, uci: played.lan, fenAfter: board.fen() };
    } catch {}
  }
  return null;
};

export const outcomeOf = (explore: Explore): Outcome | null => {
  const board = new Chess(currentFen(explore));
  if (board.isCheckmate()) return "checkmate";
  return board.isGameOver() ? "draw" : null;
};

export const playMove = (explore: Explore, uci: string): Explore | null => {
  if (outcomeOf(explore)) return null;
  const played = play(currentFen(explore), uci);
  return played ? { ...explore, moves: [...explore.moves, played] } : null;
};

export const startExplore = (fen: string, uci: string): Explore | null =>
  playMove({ startFen: fen, moves: [] }, uci);

export const undoExplore = (explore: Explore): Explore => ({
  ...explore,
  moves: explore.moves.slice(0, -1),
});

export const resetExplore = (explore: Explore): Explore => ({ ...explore, moves: [] });
