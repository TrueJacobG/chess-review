import { Chess } from "chess.js";
import type { Game } from "../chesscom/game.ts";
import type { Engine, EngineError } from "../engine/types.ts";
import { err, ok, type Result } from "../result.ts";
import { fromEngine, terminalAnalysis } from "./analyzePosition.ts";
import { parseGame } from "./parseGame.ts";
import { reviewGame } from "./reviewGame.ts";
import type { GameReview, PositionAnalysis } from "./types.ts";

export type AnalyzeError = "invalid-pgn" | EngineError;

export type Progress = (done: number, total: number, whiteWin: number) => void;

export const analyzeGame = async (
  engine: Engine,
  game: Game,
  onProgress?: Progress,
  depth?: number,
): Promise<Result<GameReview, AnalyzeError>> => {
  const parsed = parseGame(game.pgn);
  if (!parsed.ok) return err(parsed.error);
  const { moves } = parsed.value;
  const first = moves[0];
  if (!first) return err("invalid-pgn");

  const fens = [first.fenBefore, ...moves.map((move) => move.fenAfter)];
  const cache = new Map<string, PositionAnalysis>();
  const analyses: PositionAnalysis[] = [];

  for (const [index, fen] of fens.entries()) {
    const cached = cache.get(fen);
    if (cached) {
      analyses.push(cached);
    } else {
      const board = new Chess(fen);
      const terminal = terminalAnalysis(board);
      if (terminal) {
        cache.set(fen, terminal);
        analyses.push(terminal);
      } else {
        const evaluation = await engine.analyze(fen, depth);
        if (!evaluation.ok) return err(evaluation.error);
        const analysis = fromEngine(board, evaluation.value);
        cache.set(fen, analysis);
        analyses.push(analysis);
      }
    }
    onProgress?.(index + 1, fens.length, analyses[index]?.whiteWin ?? 50);
  }
  return ok(reviewGame(moves, analyses));
};
