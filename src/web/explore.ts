import { Chess } from "chess.js";
import { squaresOf } from "./chess.ts";

type Color = "w" | "b";

export type ExploreMove = {
  san: string;
  uci: string;
  fenAfter: string;
  by: "you" | "engine";
};

export type Explore = { startFen: string; you: Color; moves: ExploreMove[] };

export type Turn =
  | { kind: "you" }
  | { kind: "engine" }
  | { kind: "over"; result: "checkmate" | "draw" };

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

const sideToMove = (fen: string): Color => (new Chess(fen).turn() === "w" ? "w" : "b");

export const turnOf = (explore: Explore): Turn => {
  const board = new Chess(currentFen(explore));
  if (board.isCheckmate()) return { kind: "over", result: "checkmate" };
  if (board.isGameOver()) return { kind: "over", result: "draw" };
  return board.turn() === explore.you ? { kind: "you" } : { kind: "engine" };
};

const append = (explore: Explore, uci: string, by: ExploreMove["by"]): Explore | null => {
  if (turnOf(explore).kind !== (by === "you" ? "you" : "engine")) return null;
  const played = play(currentFen(explore), uci);
  return played ? { ...explore, moves: [...explore.moves, { ...played, by }] } : null;
};

export const startExplore = (fen: string, uci: string): Explore | null =>
  append({ startFen: fen, you: sideToMove(fen), moves: [] }, uci, "you");

export const playerMove = (explore: Explore, uci: string) => append(explore, uci, "you");

export const engineMove = (explore: Explore, uci: string) =>
  append(explore, uci, "engine");

export const undoExplore = (explore: Explore): Explore => {
  const lastYours = explore.moves.findLastIndex((move) => move.by === "you");
  return { ...explore, moves: explore.moves.slice(0, Math.max(lastYours, 0)) };
};

export const resetExplore = (explore: Explore): Explore => ({ ...explore, moves: [] });
