import { existsSync } from "node:fs";
import { join } from "node:path";
import fastifyStatic from "@fastify/static";
import Fastify, { type FastifyReply } from "fastify";
import { analyzeAndStore } from "../analysis/analyzeAndStore.ts";
import { analyzePosition } from "../analysis/analyzePosition.ts";
import { parseGame } from "../analysis/parseGame.ts";
import { colorOf } from "../analysis/summary.ts";
import type { ClientError } from "../chesscom/client.ts";
import type { Game } from "../chesscom/game.ts";
import type { GameStore } from "../db/gameStore.ts";
import type { ReviewStore, StoredReview } from "../db/reviewStore.ts";
import type { Result } from "../result.ts";
import {
  evaluateRequestSchema,
  type GameDetail,
  gamesQuerySchema,
  type LineMove,
  type SyncSummaryDto,
} from "../shared/api.ts";
import { parseUsername } from "../shared/username.ts";
import { computeStats } from "../stats/computeStats.ts";
import { loadReviews } from "../stats/loadReviews.ts";
import { createAnalysisQueue, type RunAnalysis } from "./analysisQueue.ts";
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
const QUICK_DEPTH = 12;
const EXPLORE_DEPTH = 14;
const BATCH_MAX = 50;
const SYNC_INTERVAL_MS = 10 * 60 * 1000;

const toReviewDto = (stored: StoredReview): NonNullable<GameDetail["review"]> => ({
  engine: stored.engine,
  depth: stored.depth,
  analyzedAt: stored.analyzedAt.toISOString(),
  accuracy: stored.review.accuracy,
  moves: stored.review.moves,
});

const lineOf = (game: Game): LineMove[] => {
  const parsed = parseGame(game.pgn);
  return parsed.ok
    ? parsed.value.moves.map(({ ply, color, san, uci, fenBefore, fenAfter }) => ({
        ply,
        color,
        san,
        uci,
        fenBefore,
        fenAfter,
      }))
    : [];
};

export const createApp = (deps: AppDeps) => {
  const app = Fastify();
  const depths = { quick: Math.min(QUICK_DEPTH, deps.depth), deep: deps.depth };

  const runAnalysis: RunAnalysis = async (game, depth, onProgress) => {
    const engine = await deps.engine.get();
    if (!engine.ok) return engine;
    const result = await analyzeAndStore(
      { engine: engine.value, reviews: deps.reviews, now: deps.now, depth },
      game,
      onProgress,
    );
    if (!result.ok && result.error !== "invalid-pgn") deps.engine.reset();
    return result;
  };
  const queue = createAnalysisQueue(runAnalysis);
  const analysisOf = (uuid: string) => queue.status(uuid)?.state ?? null;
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

  const invalidUsername = (reply: FastifyReply) =>
    problem(reply, 400, "invalid-username", "Not a valid chess.com username");

  const findGame = async (username: string, uuid: string): Promise<Game | null> => {
    const game = await deps.games.getGame(uuid);
    return game && colorOf(game, username) ? game : null;
  };

  const detailOf = async (game: Game, username: string): Promise<GameDetail | null> => {
    const stored = await deps.reviews.getReview(game.uuid);
    const reviewed = stored
      ? {
          depth: stored.depth,
          analyzedAt: stored.analyzedAt,
          accuracy: stored.review.accuracy,
        }
      : undefined;
    const summary = summarize(game, username, reviewed);
    return summary
      ? {
          game: { ...summary, analysis: analysisOf(game.uuid) },
          review: stored ? toReviewDto(stored) : null,
          analysis: queue.status(game.uuid),
          line: lineOf(game),
          depths,
        }
      : null;
  };

  app.post("/api/engine/evaluate", async (request, reply) => {
    const body = evaluateRequestSchema.safeParse(request.body);
    if (!body.success) return problem(reply, 400, "invalid-fen", "Not a valid position");
    const engine = await deps.engine.get();
    if (!engine.ok) return problem(reply, 503, "engine-missing", "Stockfish not found");
    const depth = Math.min(EXPLORE_DEPTH, deps.depth);
    const result = await analyzePosition(engine.value, body.data.fen, depth);
    if (result.ok) return { ...result.value, depth };
    if (result.error === "invalid-fen") {
      return problem(reply, 400, "invalid-fen", "Not a valid position");
    }
    deps.engine.reset();
    return result.error === "not-found"
      ? problem(reply, 503, "engine-missing", "Stockfish not found")
      : problem(reply, 503, "engine-crashed", "Stockfish stopped unexpectedly");
  });

  app.get("/api/players", async () => ({
    players: (await deps.games.recentPlayers(RECENT_PLAYERS)).map((player) => ({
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
      await deps.games.listGames(username),
      username,
      await deps.reviews.reviewedGames(),
    ).map((summary) => ({ ...summary, analysis: analysisOf(summary.uuid) }));
    return { username, ...pageOf(history, query.data) };
  });

  app.get<GameParams>("/api/players/:username/games/:uuid", async (request, reply) => {
    const username = parseUsername(request.params.username);
    if (!username) return invalidUsername(reply);
    const game = await findGame(username, request.params.uuid);
    const detail = game ? await detailOf(game, username) : null;
    if (!detail) return problem(reply, 404, "game-not-found", "Game not found");
    return detail;
  });

  app.post<GameParams & { Querystring: { depth?: string } }>(
    "/api/players/:username/games/:uuid/analyze",
    async (request, reply) => {
      const username = parseUsername(request.params.username);
      if (!username) return invalidUsername(reply);
      const game = await findGame(username, request.params.uuid);
      if (!game) return problem(reply, 404, "game-not-found", "Game not found");
      const depth = request.query.depth === "deep" ? depths.deep : depths.quick;
      const reviewedDepth =
        (await deps.reviews.reviewedGames()).get(game.uuid)?.depth ?? 0;
      if (reviewedDepth < depth) queue.enqueue(game, depth, true);
      return detailOf(game, username);
    },
  );

  app.post<PlayerParams & { Querystring: { last?: string } }>(
    "/api/players/:username/analyze",
    async (request, reply) => {
      const username = parseUsername(request.params.username);
      if (!username) return invalidUsername(reply);
      const last = Number(request.query.last ?? "10");
      if (!Number.isInteger(last) || last < 1 || last > BATCH_MAX) {
        return problem(reply, 400, "invalid-query", "Invalid batch size");
      }
      const reviewed = await deps.reviews.reviewedGames();
      const pending = (await deps.games.listGames(username))
        .toReversed()
        .filter((game) => !reviewed.has(game.uuid) && analysisOf(game.uuid) === null)
        .slice(0, last);
      for (const game of pending) queue.enqueue(game, depths.quick, false);
      return { queued: pending.length };
    },
  );

  app.get<PlayerParams>("/api/players/:username/stats", async (request, reply) => {
    const username = parseUsername(request.params.username);
    if (!username) return invalidUsername(reply);
    const games = await deps.games.listGames(username);
    const reviews = await loadReviews(games, deps.reviews);
    return computeStats({ username, games, reviews });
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

  return Object.assign(app, { analysisIdle: queue.idle });
};

export const defaultStaticDir = (projectRoot: string) => join(projectRoot, "dist", "web");
