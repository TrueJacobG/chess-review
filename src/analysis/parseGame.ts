import { Chess } from "chess.js";
import { err, ok, type Result } from "../result.ts";
import type { ParsedMove } from "./types.ts";

export type ParsedGame = { moves: ParsedMove[]; headers: Record<string, string> };

const CLOCK = /\[%clk (\d+):(\d{2}):(\d{2}(?:\.\d+)?)\]/;

const clockSeconds = (comment: string | undefined): number | null => {
  const match = comment ? CLOCK.exec(comment) : null;
  if (!match) return null;
  const [, hours, minutes, seconds] = match;
  return Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds);
};

export const parseGame = (pgn: string): Result<ParsedGame, "invalid-pgn"> => {
  const chess = new Chess();
  try {
    chess.loadPgn(pgn);
  } catch {
    return err("invalid-pgn");
  }
  const history = chess.history({ verbose: true });
  if (history.length === 0) return err("invalid-pgn");

  const comments = new Map(chess.getComments().map(({ fen, comment }) => [fen, comment]));
  const moves = history.map(
    (move, index): ParsedMove => ({
      ply: index + 1,
      color: move.color,
      san: move.san,
      uci: `${move.from}${move.to}${move.promotion ?? ""}`,
      fenBefore: move.before,
      fenAfter: move.after,
      clockSeconds: clockSeconds(comments.get(move.after)),
    }),
  );
  return ok({ moves, headers: chess.getHeaders() });
};
