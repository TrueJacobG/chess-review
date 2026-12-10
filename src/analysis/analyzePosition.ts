import { Chess, validateFen } from "chess.js";
import type { Engine, EngineError, PositionEval, Score } from "../engine/types.ts";
import { err, ok, type Result } from "../result.ts";
import type { PositionAnalysis } from "./types.ts";
import { winPercent } from "./winPercent.ts";

export type PositionError = "invalid-fen" | EngineError;

const negate = (score: Score): Score => ({ kind: score.kind, value: 0 - score.value });

export const terminalAnalysis = (board: Chess): PositionAnalysis | null => {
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

export const fromEngine = (board: Chess, evaluation: PositionEval): PositionAnalysis => {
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

export const analyzePosition = async (
  engine: Engine,
  fen: string,
  depth: number,
): Promise<Result<PositionAnalysis, PositionError>> => {
  if (!validateFen(fen).ok) return err("invalid-fen");
  const board = new Chess(fen);
  const terminal = terminalAnalysis(board);
  if (terminal) return ok(terminal);
  const evaluation = await engine.analyze(fen, depth);
  if (!evaluation.ok) return err(evaluation.error);
  return ok(fromEngine(board, evaluation.value));
};
