import { existsSync } from "node:fs";
import { join } from "node:path";
import fastifyStatic from "@fastify/static";
import Fastify, { type FastifyReply } from "fastify";
import { analyzeAndStore } from "../analysis/analyzeAndStore.ts";
import { colorOf } from "../analysis/summary.ts";
import type { ClientError } from "../chesscom/client.ts";
import type { Game } from "../chesscom/game.ts";
import type { GameStore } from "../db/gameStore.ts";
import type { ReviewStore, StoredReview } from "../db/reviewStore.ts";
import type { EngineError } from "../engine/types.ts";
import type { Result } from "../result.ts";
import { type GameDetail, gamesQuerySchema, type SyncSummaryDto } from "../shared/api.ts";
import { parseUsername } from "../shared/username.ts";
import { computeStats } from "../stats/computeStats.ts";
import { loadReviews } from "../stats/loadReviews.ts";
import type { EngineProvider } from "./engineProvider.ts";
import { buildHistory, pageOf } from "./history.ts";
import { summarize } from "./summarize.ts";
import { createSyncScheduler } from "./syncScheduler.ts";

export type AppDeps = {
  games: GameStore;
  reviews: ReviewStore;
  engine: EngineProvider;
  depth: number;
  now: () => Date;
  sync: (username: string) => Promise<Result<SyncSummaryDto, ClientError>>;
  staticDir?: string;
};

type PlayerParams = { Params: { username: string } };
type GameParams = { Params: { username: string; uuid: string } };

const RECENT_PLAYERS = 20;
const SYNC_INTERVAL_MS = 10 * 60 * 1000;

const toReviewDto = (stored: StoredReview): NonNullable<GameDetail["review"]> => ({
  engine: stored.engine,
  depth: stored.depth,
  analyzedAt: stored.analyzedAt.toISOString(),
  accuracy: stored.review.accuracy,
  moves: stored.review.moves,
});

export const createApp = (deps: AppDeps) => {
  const app = Fastify();
  const scheduler = createSyncScheduler({
    sync: deps.sync,
    now: deps.now,
    minIntervalMs: SYNC_INTERVAL_MS,
  });

  const problem = (reply: FastifyReply, status: number, code: string, title: string) =>
    reply
      .code(status)
      .type("application/problem+json")
      .send({ type: `urn:chess-review:${code}`, title, status });

  const engineProblem = (reply: FastifyReply, error: EngineError) =>
    error === "not-found"
      ? problem(reply, 503, "engine-missing", "Stockfish was not found")
      : problem(reply, 503, "engine-crashed", "Stockfish stopped unexpectedly");

  const invalidUsername = (reply: FastifyReply) =>
    problem(reply, 400, "invalid-username", "Not a valid chess.com username");

  const findGame = (username: string, uuid: string): Game | null => {
    const game = deps.games.getGame(uuid);
    return game && colorOf(game, username) ? game : null;
  };

  const detailOf = (game: Game, username: string): GameDetail | null => {
    const stored = deps.reviews.getReview(game.uuid);
    const reviewed = stored
      ? {
          depth: stored.depth,
          analyzedAt: stored.analyzedAt,
          accuracy: stored.review.accuracy,
        }
      : undefined;
    const summary = summarize(game, username, reviewed);
    return summary
      ? { game: summary, review: stored ? toReviewDto(stored) : null }
      : null;
  };

  app.get("/api/players", async () => ({
    players: deps.games.recentPlayers(RECENT_PLAYERS).map((player) => ({
      ...player,
      lastActiveAt: player.lastActiveAt.toISOString(),
    })),
  }));

  app.get<PlayerParams>("/api/players/:username/games", async (request, reply) => {
    const username = parseUsername(request.params.username);
    if (!username) return invalidUsername(reply);
    const query = gamesQuerySchema.safeParse(request.query);
    if (!query.success) return problem(reply, 400, "invalid-query", "Invalid filters");
    const history = buildHistory(
      deps.games.listGames(username),
      username,
      deps.reviews.reviewedGames(),
    );
    return { username, ...pageOf(history, query.data) };
  });

  app.get<GameParams>("/api/players/:username/games/:uuid", async (request, reply) => {
    const username = parseUsername(request.params.username);
    if (!username) return invalidUsername(reply);
    const game = findGame(username, request.params.uuid);
    const detail = game ? detailOf(game, username) : null;
    if (!detail) return problem(reply, 404, "game-not-found", "Game not found");
    return detail;
  });

  app.post<GameParams>(
    "/api/players/:username/games/:uuid/analyze",
    async (request, reply) => {
      const username = parseUsername(request.params.username);
      if (!username) return invalidUsername(reply);
      const game = findGame(username, request.params.uuid);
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
      return detailOf(game, username);
    },
  );

  app.get<PlayerParams>("/api/players/:username/stats", async (request, reply) => {
    const username = parseUsername(request.params.username);
    if (!username) return invalidUsername(reply);
    const games = deps.games.listGames(username);
    return computeStats({ username, games, reviews: loadReviews(games, deps.reviews) });
  });

  app.post<PlayerParams & { Querystring: { force?: string } }>(
    "/api/players/:username/sync",
    async (request, reply) => {
      const username = parseUsername(request.params.username);
      if (!username) return invalidUsername(reply);
      const result = await scheduler.run(username, request.query.force === "true");
      if (!result.ok) {
        const status = result.error === "not-found" ? 404 : 502;
        return problem(reply, status, `sync-${result.error}`, "Sync failed");
      }
      return result.value;
    },
  );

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
