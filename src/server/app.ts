import { existsSync } from "node:fs";
import { join } from "node:path";
import fastifyStatic from "@fastify/static";
import Fastify, { type FastifyReply } from "fastify";
import {
  analyzeErrorType,
  createAnalysisQueue,
  type RunAnalysis,
} from "../analysis/analysisQueue.ts";
import { analyzeAndStore } from "../analysis/analyzeAndStore.ts";
import { analyzePosition } from "../analysis/analyzePosition.ts";
import { parseGame } from "../analysis/parseGame.ts";
import { reviewFromEvals } from "../analysis/reviewFromEvals.ts";
import { colorOf } from "../analysis/summary.ts";
import type { Game } from "../chesscom/game.ts";
import { LOCAL_DEVICE } from "../db/device.ts";
import type { GameStore } from "../db/gameStore.ts";
import type { ReviewStore, StoredReview } from "../db/reviewStore.ts";
import type { EngineProvider } from "../engine/engineProvider.ts";
import { err, type Result } from "../result.ts";
import {
  evaluateRequestSchema,
  type GameDetail,
  gamesQuerySchema,
  type LineMove,
  openingsQuerySchema,
  reviewUploadSchema,
  type SyncSummaryDto,
  usageEventSchema,
} from "../shared/api.ts";
import { isSite, type Player, parsePlayer } from "../shared/player.ts";
import { computeStats } from "../stats/computeStats.ts";
import { loadReviews } from "../stats/loadReviews.ts";
import { openingMoves } from "../stats/openingTree.ts";
import { puzzlesFrom } from "../stats/puzzles.ts";
import type { ClientError } from "../sync/source.ts";
import { buildHistory, pageOf } from "./history.ts";
import { type HostedDeps, registerHosted } from "./hosted.ts";
import { sendProblem } from "./problem.ts";
import { summarize } from "./summarize.ts";
import { createSyncScheduler } from "./syncScheduler.ts";

declare module "fastify" {
  interface FastifyRequest {
    deviceId: string;
  }
}

export type AppDeps = {
  games: GameStore;
  reviews: ReviewStore;
  engine: EngineProvider;
  depth: number;
  now: () => Date;
  sync: (player: Player) => Promise<Result<SyncSummaryDto, ClientError>>;
  staticDir?: string;
  hosted?: HostedDeps;
};

type PlayerParams = { Params: { site: string; username: string } };
type GameParams = { Params: { site: string; username: string; uuid: string } };

const playerOf = ({ site, username }: { site: string; username: string }) => {
  if (!isSite(site)) return null;
  const player = parsePlayer(username, site);
  return player?.site === site ? player : null;
};

const RECENT_PLAYERS = 20;
const QUICK_DEPTH = 12;
const EXPLORE_DEPTH = 14;
const BATCH_MAX = 50;
const MAX_PUZZLES = 100;
const SYNC_INTERVAL_MS = 10 * 60 * 1000;
const BODY_LIMIT = 1024 * 1024;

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
  const app = Fastify({ bodyLimit: BODY_LIMIT });
  app.decorateRequest("deviceId", LOCAL_DEVICE);
  if (deps.hosted) registerHosted(app, deps.hosted, deps.now);
  const depths = { quick: Math.min(QUICK_DEPTH, deps.depth), deep: deps.depth };

  const runAnalysis: RunAnalysis<Game> = async (game, depth, onProgress) => {
    const engine = await deps.engine.get();
    if (!engine.ok) return err(analyzeErrorType(engine.error));
    const result = await analyzeAndStore(
      {
        engine: engine.value,
        reviews: deps.reviews,
        deviceId: LOCAL_DEVICE,
        now: deps.now,
        depth,
      },
      game,
      onProgress,
    );
    if (result.ok) return result;
    if (result.error !== "invalid-pgn") deps.engine.reset();
    return err(analyzeErrorType(result.error));
  };
  const queue = createAnalysisQueue(runAnalysis);
  const analysisOf = (uuid: string) => queue.status(uuid)?.state ?? null;
  const scheduler = createSyncScheduler({
    sync: deps.sync,
    now: deps.now,
    minIntervalMs: SYNC_INTERVAL_MS,
  });

  const problem = sendProblem;

  const invalidReview = (reply: FastifyReply) =>
    problem(reply, 400, "invalid-review", "The evaluations do not fit this game");

  const invalidUsername = (reply: FastifyReply) =>
    problem(reply, 400, "invalid-username", "Not a valid username");

  const findGame = async (player: Player, uuid: string): Promise<Game | null> => {
    const game = await deps.games.getGame(uuid);
    return game?.site === player.site && colorOf(game, player.username) ? game : null;
  };

  const detailOf = async (
    game: Game,
    username: string,
    deviceId: string,
  ): Promise<GameDetail | null> => {
    const stored = await deps.reviews.getReview(deviceId, game.uuid);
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

  if (!deps.hosted) {
    app.post("/api/engine/evaluate", async (request, reply) => {
      const body = evaluateRequestSchema.safeParse(request.body);
      if (!body.success)
        return problem(reply, 400, "invalid-fen", "Not a valid position");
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
  }

  app.get("/api/players", async (request) => ({
    players: (await deps.games.recentPlayers(request.deviceId, RECENT_PLAYERS)).map(
      (recent) => ({
        ...recent,
        lastActiveAt: recent.lastActiveAt.toISOString(),
      }),
    ),
  }));

  app.get<PlayerParams>("/api/players/:site/:username/games", async (request, reply) => {
    const player = playerOf(request.params);
    if (!player) return invalidUsername(reply);
    const { username } = player;
    const query = gamesQuerySchema.safeParse(request.query);
    if (!query.success) return problem(reply, 400, "invalid-query", "Invalid filters");
    const history = buildHistory(
      await deps.games.listGames(player),
      username,
      await deps.reviews.reviewedGames(request.deviceId),
    ).map((summary) => ({ ...summary, analysis: analysisOf(summary.uuid) }));
    return { username, ...pageOf(history, query.data) };
  });

  app.get<GameParams>(
    "/api/players/:site/:username/games/:uuid",
    async (request, reply) => {
      const player = playerOf(request.params);
      if (!player) return invalidUsername(reply);
      const { username } = player;
      const game = await findGame(player, request.params.uuid);
      const detail = game ? await detailOf(game, username, request.deviceId) : null;
      if (!detail) return problem(reply, 404, "game-not-found", "Game not found");
      return detail;
    },
  );

  if (!deps.hosted) {
    app.post<GameParams & { Querystring: { depth?: string } }>(
      "/api/players/:site/:username/games/:uuid/analyze",
      async (request, reply) => {
        const player = playerOf(request.params);
        if (!player) return invalidUsername(reply);
        const { username } = player;
        const game = await findGame(player, request.params.uuid);
        if (!game) return problem(reply, 404, "game-not-found", "Game not found");
        const depth = request.query.depth === "deep" ? depths.deep : depths.quick;
        const reviewedDepth =
          (await deps.reviews.reviewedGames(request.deviceId)).get(game.uuid)?.depth ?? 0;
        if (reviewedDepth < depth) queue.enqueue(game, depth, true);
        return detailOf(game, username, request.deviceId);
      },
    );

    app.post<PlayerParams & { Querystring: { last?: string } }>(
      "/api/players/:site/:username/analyze",
      async (request, reply) => {
        const player = playerOf(request.params);
        if (!player) return invalidUsername(reply);
        const { username } = player;
        const last = Number(request.query.last ?? "10");
        if (!Number.isInteger(last) || last < 1 || last > BATCH_MAX) {
          return problem(reply, 400, "invalid-query", "Invalid batch size");
        }
        const reviewed = await deps.reviews.reviewedGames(request.deviceId);
        const pending = (await deps.games.listGames(player))
          .toReversed()
          .filter((game) => !reviewed.has(game.uuid) && analysisOf(game.uuid) === null)
          .slice(0, last);
        for (const game of pending) queue.enqueue(game, depths.quick, false);
        return { queued: pending.length };
      },
    );
  }

  app.get("/api/config", async () => ({ mode: deps.hosted ? "hosted" : "local" }));

  const { hosted } = deps;
  if (hosted) {
    app.post("/api/events", async (request, reply) => {
      const event = usageEventSchema.safeParse(request.body);
      if (!event.success)
        return problem(reply, 400, "invalid-event", "Not a known event");
      await hosted.events.record({
        ...event.data,
        deviceId: request.deviceId,
        at: deps.now().toISOString(),
      });
      return reply.status(204).send();
    });

    app.post<GameParams>(
      "/api/players/:site/:username/games/:uuid/review",
      async (request, reply) => {
        const player = playerOf(request.params);
        if (!player) return invalidUsername(reply);
        const { username } = player;
        const body = reviewUploadSchema.safeParse(request.body);
        if (!body.success) return invalidReview(reply);
        const game = await findGame(player, request.params.uuid);
        if (!game) return problem(reply, 404, "game-not-found", "Game not found");
        const review = reviewFromEvals(game.pgn, body.data.positions);
        if (!review.ok) return invalidReview(reply);
        await deps.reviews.saveReview(request.deviceId, game.uuid, review.value, {
          engine: body.data.engine,
          depth: body.data.depth,
          analyzedAt: deps.now(),
        });
        return detailOf(game, username, request.deviceId);
      },
    );
  }

  app.get<PlayerParams>("/api/players/:site/:username/stats", async (request, reply) => {
    const player = playerOf(request.params);
    if (!player) return invalidUsername(reply);
    const { username } = player;
    const games = await deps.games.listGames(player);
    const reviews = await loadReviews(games, deps.reviews, request.deviceId);
    return computeStats({ username, games, reviews });
  });

  app.get<PlayerParams>(
    "/api/players/:site/:username/puzzles",
    async (request, reply) => {
      const player = playerOf(request.params);
      if (!player) return invalidUsername(reply);
      const games = await deps.games.listGames(player);
      const reviews = await loadReviews(games, deps.reviews, request.deviceId);
      return {
        puzzles: puzzlesFrom(games, reviews, player.username).slice(0, MAX_PUZZLES),
      };
    },
  );

  app.get<PlayerParams>(
    "/api/players/:site/:username/openings",
    async (request, reply) => {
      const player = playerOf(request.params);
      if (!player) return invalidUsername(reply);
      const query = openingsQuerySchema.safeParse(request.query);
      if (!query.success)
        return problem(reply, 400, "invalid-query", "Invalid opening path");
      const games = await deps.games.listGames(player);
      return openingMoves(games, player.username, query.data.color, query.data.moves);
    },
  );

  app.post<PlayerParams & { Querystring: { force?: string } }>(
    "/api/players/:site/:username/sync",
    async (request, reply) => {
      const player = playerOf(request.params);
      if (!player) return invalidUsername(reply);
      await deps.games.touchPlayer(request.deviceId, player, deps.now());
      const result = await scheduler.run(player, request.query.force === "true");
      if (!result.ok) {
        const status = result.error === "not-found" ? 404 : 502;
        return problem(reply, status, `sync-${result.error}`, "Sync failed");
      }
      return result.value;
    },
  );

  if (deps.staticDir && existsSync(deps.staticDir)) {
    const staticDir = deps.staticDir;
    app.register(fastifyStatic, {
      root: staticDir,
      setHeaders: (response, path) => {
        if (path.startsWith(join(staticDir, "engine")))
          response.header("cache-control", "public, max-age=31536000, immutable");
      },
    });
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
