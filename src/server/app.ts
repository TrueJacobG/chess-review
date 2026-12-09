import { existsSync } from "node:fs";
import { join } from "node:path";
import fastifyStatic from "@fastify/static";
import Fastify, { type FastifyReply } from "fastify";
import { analyzeAndStore } from "../analysis/analyzeAndStore.ts";
import type { ClientError } from "../chesscom/client.ts";
import type { Game } from "../chesscom/game.ts";
import type { GameStore } from "../db/gameStore.ts";
import type { ReviewStore, StoredReview } from "../db/reviewStore.ts";
import type { EngineError } from "../engine/types.ts";
import type { Result } from "../result.ts";
import type { GameDetail, GameSummary, SyncSummaryDto } from "../shared/api.ts";
import { computeStats } from "../stats/computeStats.ts";
import { loadReviews } from "../stats/loadReviews.ts";
import type { EngineProvider } from "./engineProvider.ts";
import { summarize } from "./summarize.ts";

export type AppDeps = {
  username: string;
  games: GameStore;
  reviews: ReviewStore;
  engine: EngineProvider;
  depth: number;
  now: () => Date;
  sync: () => Promise<Result<SyncSummaryDto, ClientError>>;
  staticDir?: string;
};

const toReviewDto = (stored: StoredReview): NonNullable<GameDetail["review"]> => ({
  engine: stored.engine,
  depth: stored.depth,
  analyzedAt: stored.analyzedAt.toISOString(),
  accuracy: stored.review.accuracy,
  moves: stored.review.moves,
});

export const createApp = (deps: AppDeps) => {
  const app = Fastify();

  const problem = (reply: FastifyReply, status: number, code: string, title: string) =>
    reply
      .code(status)
      .type("application/problem+json")
      .send({ type: `urn:chess-review:${code}`, title, status });

  const engineProblem = (reply: FastifyReply, error: EngineError) =>
    error === "not-found"
      ? problem(reply, 503, "engine-missing", "Stockfish was not found")
      : problem(reply, 503, "engine-crashed", "Stockfish stopped unexpectedly");

  const findGame = (uuid: string): Game | undefined =>
    deps.games.listGames(deps.username).find((game) => game.uuid === uuid);

  const detailOf = (game: Game): GameDetail | null => {
    const stored = deps.reviews.getReview(game.uuid);
    const reviewed = stored
      ? {
          depth: stored.depth,
          analyzedAt: stored.analyzedAt,
          accuracy: stored.review.accuracy,
        }
      : undefined;
    const summary = summarize(game, deps.username, reviewed);
    return summary
      ? { game: summary, review: stored ? toReviewDto(stored) : null }
      : null;
  };

  app.get("/api/games", async () => {
    const reviewed = deps.reviews.reviewedGames();
    const summaries = deps.games
      .listGames(deps.username)
      .map((game) => summarize(game, deps.username, reviewed.get(game.uuid)))
      .filter((summary): summary is GameSummary => summary !== null)
      .sort((a, b) => b.playedAt.localeCompare(a.playedAt));
    return { username: deps.username, games: summaries };
  });

  app.get<{ Params: { uuid: string } }>("/api/games/:uuid", async (request, reply) => {
    const game = findGame(request.params.uuid);
    const detail = game ? detailOf(game) : null;
    if (!detail) return problem(reply, 404, "game-not-found", "Game not found");
    return detail;
  });

  app.post<{ Params: { uuid: string } }>(
    "/api/games/:uuid/analyze",
    async (request, reply) => {
      const game = findGame(request.params.uuid);
      if (!game) return problem(reply, 404, "game-not-found", "Game not found");

      const engine = await deps.engine.get();
      if (!engine.ok) return engineProblem(reply, engine.error);
      const result = await analyzeAndStore(
        {
          engine: engine.value,
          reviews: deps.reviews,
          now: deps.now,
          depth: deps.depth,
        },
        game,
      );
      if (!result.ok) {
        if (result.error === "invalid-pgn") {
          return problem(reply, 422, "invalid-pgn", "Could not read this game's moves");
        }
        deps.engine.reset();
        return engineProblem(reply, result.error);
      }
      return detailOf(game);
    },
  );

  app.get("/api/stats", async () => {
    const games = deps.games.listGames(deps.username);
    return computeStats({
      username: deps.username,
      games,
      reviews: loadReviews(games, deps.reviews),
    });
  });

  app.post("/api/sync", async (_request, reply) => {
    const result = await deps.sync();
    if (!result.ok) {
      const status = result.error === "not-found" ? 404 : 502;
      return problem(reply, status, `sync-${result.error}`, "Sync failed");
    }
    return result.value;
  });

  if (deps.staticDir && existsSync(deps.staticDir)) {
    const staticDir = deps.staticDir;
    app.register(fastifyStatic, { root: staticDir });
    app.setNotFoundHandler((request, reply) => {
      if (request.method !== "GET" || request.url.startsWith("/api/")) {
        return problem(reply, 404, "not-found", "Not found");
      }
      return reply.type("text/html").sendFile("index.html", staticDir);
    });
  }

  return app;
};

export const defaultStaticDir = (projectRoot: string) => join(projectRoot, "dist", "web");
