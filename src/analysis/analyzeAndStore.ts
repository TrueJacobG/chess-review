import type { Game } from "../chesscom/game.ts";
import type { ReviewStore } from "../db/reviewStore.ts";
import type { Engine } from "../engine/types.ts";
import { err, ok, type Result } from "../result.ts";
import { type AnalyzeError, analyzeGame, type Progress } from "./analyzeGame.ts";
import type { GameReview } from "./types.ts";

export type AnalyzeDeps = {
  engine: Engine;
  reviews: ReviewStore;
  deviceId: string;
  now: () => Date;
  depth: number;
};

export const analyzeAndStore = async (
  { engine, reviews, deviceId, now, depth }: AnalyzeDeps,
  game: Game,
  onProgress?: Progress,
): Promise<Result<GameReview, AnalyzeError>> => {
  const result = await analyzeGame(engine, game, onProgress, depth);
  if (!result.ok) return err(result.error);
  await reviews.saveReview(deviceId, game.uuid, result.value, {
    engine: engine.name,
    depth,
    analyzedAt: now(),
  });
  return ok(result.value);
};
