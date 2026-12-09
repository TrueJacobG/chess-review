import { Chess } from "chess.js";
import type { Game } from "../chesscom/game.ts";
import type { Engine, EngineError, PositionEval, Score } from "../engine/types.ts";
import { err, ok, type Result } from "../result.ts";
import { parseGame } from "./parseGame.ts";
import { reviewGame } from "./reviewGame.ts";
import type { GameReview, PositionAnalysis } from "./types.ts";
import { winPercent } from "./winPercent.ts";

export type AnalyzeError = "invalid-pgn" | EngineError;

export type Progress = (done: number, total: number, whiteWin: number) => void;

const negate = (score: Score): Score => ({ kind: score.kind, value: 0 - score.value });

const terminalAnalysis = (board: Chess): PositionAnalysis | null => {
  if (board.isCheckmate()) {
    const whiteMated = board.turn() === "w";
    return {
      whiteWin: whiteMated ? 0 : 100,
      score: { kind: "mate", value: 0 },
      bestUci: null,
      pv: [],
    };
  }
  if (board.isDraw()) {
    return { whiteWin: 50, score: { kind: "cp", value: 0 }, bestUci: null, pv: [] };
  }
  return null;
};

const fromEngine = (board: Chess, evaluation: PositionEval): PositionAnalysis => {
  const best = evaluation.lines[0];
  if (!best)
    return { whiteWin: 50, score: { kind: "cp", value: 0 }, bestUci: null, pv: [] };
  const whiteToMove = board.turn() === "w";
  const win = winPercent(best.score);
  return {
    whiteWin: whiteToMove ? win : 100 - win,
    score: whiteToMove ? best.score : negate(best.score),
    bestUci: best.pv[0] ?? null,
    pv: best.pv,
  };
};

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
