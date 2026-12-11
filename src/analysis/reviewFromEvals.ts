import { Chess } from "chess.js";
import { err, ok, type Result } from "../result.ts";
import type { EngineLineDto } from "../shared/api.ts";
import { fromEngine, terminalAnalysis } from "./analyzePosition.ts";
import { parseGame } from "./parseGame.ts";
import { reviewGame } from "./reviewGame.ts";
import type { GameReview, PositionAnalysis } from "./types.ts";

export type ReviewUploadError = "invalid-pgn" | "invalid-review";

const isLegal = (board: Chess, uci: string) =>
  board
    .moves({ verbose: true })
    .some((move) => `${move.from}${move.to}${move.promotion ?? ""}` === uci);

const analysisOf = (fen: string, line: EngineLineDto | null): PositionAnalysis | null => {
  const board = new Chess(fen);
  const terminal = terminalAnalysis(board);
  if (terminal) return terminal;
  if (!line) return null;
  const best = line.pv[0];
  if (best !== undefined && !isLegal(board, best)) return null;
  return fromEngine(board, { lines: [{ multipv: 1, depth: 0, ...line }] });
};

export const reviewFromEvals = (
  pgn: string,
  positions: (EngineLineDto | null)[],
): Result<GameReview, ReviewUploadError> => {
  const parsed = parseGame(pgn);
  if (!parsed.ok) return err("invalid-pgn");
  const { moves } = parsed.value;
  const first = moves[0];
  if (!first) return err("invalid-pgn");
  const fens = [first.fenBefore, ...moves.map((move) => move.fenAfter)];
  if (fens.length !== positions.length) return err("invalid-review");

  const analyses = fens.map((fen, index) => analysisOf(fen, positions[index] ?? null));
  const complete = analyses.filter((analysis) => analysis !== null);
  if (complete.length !== analyses.length) return err("invalid-review");
  return ok(reviewGame(moves, complete));
};
