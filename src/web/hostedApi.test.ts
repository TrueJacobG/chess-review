import { Chess } from "chess.js";
import { afterEach, describe, expect, it } from "vitest";
import { createEventStore } from "../db/eventStore.ts";
import { createGameStore } from "../db/gameStore.ts";
import { openDb } from "../db/open.ts";
import { createReviewStore } from "../db/reviewStore.ts";
import { createEngine } from "../engine/engine.ts";
import { createEngineProvider } from "../engine/engineProvider.ts";
import { err, ok } from "../result.ts";
import { createApp } from "../server/app.ts";
import { gameDetailSchema, gamesPageSchema } from "../shared/api.ts";
import type { Player } from "../shared/player.ts";
import { scriptedTransport } from "../testing/fakeStockfish.ts";
import { game } from "../testing/fixtures.ts";
import { createHostedApi, type HttpApi } from "./hostedApi.ts";

const pgn = '[Event "x"]\n\n1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0';
const DEVICE = "0b5c1e2a-7d3f-4a8e-9c61-2f4d8b7a9e10";
const uuid = game().uuid;
const options = { threads: 1, hashMb: 16, multiPv: 1, depth: 12 };

const browserStockfish = () => {
  let fen = "";
  return scriptedTransport((command, emit) => {
    if (command === "uci") {
      emit("id name Stockfish 19 WASM");
      emit("uciok");
    }
    if (command === "isready") emit("readyok");
    if (command.startsWith("position fen ")) fen = command.slice("position fen ".length);
    if (command.startsWith("go depth")) {
      const [move] = new Chess(fen).moves({ verbose: true });
      const best = move ? `${move.from}${move.to}` : "0000";
      emit(`info depth 12 multipv 1 score cp 20 pv ${best}`);
      emit(`bestmove ${best}`);
    }
  });
};

const PLAYER: Player = { site: "chesscom", username: "Player" };

const server = async () => {
  const db = openDb(":memory:");
  const games = createGameStore(db);
  await games.saveMonth(PLAYER, "2023-11", [game({ pgn })], new Date());
  return createApp({
    games,
    reviews: createReviewStore(db),
    engine: createEngineProvider(async () => err("not-found")),
    depth: 18,
    now: () => new Date("2026-12-09T20:00:00.000Z"),
    sync: async () => ok({ monthsFetched: 0, gamesStored: 0, gamesSkipped: 0 }),
    hosted: {
      newDeviceId: () => DEVICE,
      proxySecret: null,
      events: createEventStore(db),
    },
  });
};

type App = Awaited<ReturnType<typeof server>>;
let apps: App[] = [];
afterEach(async () => {
  await Promise.all(apps.map((app) => app.close()));
  apps = [];
});

const httpOver = (app: App): HttpApi => {
  const headers = { cookie: `chess_review_device=${DEVICE}` };
  const base = ({ site, username }: Player) => `/api/players/${site}/${username}`;
  const path = (player: Player, id: string) => `${base(player)}/games/${id}`;
  return {
    fetchGame: async (player, id) =>
      gameDetailSchema.parse(
        (await app.inject({ url: path(player, id), headers })).json(),
      ),
    fetchUnanalyzed: async (player, limit) => {
      const url = `${base(player)}/games?analyzed=no&limit=${limit}`;
      return gamesPageSchema.parse((await app.inject({ url, headers })).json());
    },
    uploadReview: async (player, id, upload) => {
      const response = await app.inject({
        method: "POST",
        url: `${path(player, id)}/review`,
        headers: { ...headers, "content-type": "application/json" },
        payload: JSON.stringify(upload),
      });
      if (response.statusCode !== 200) throw new Error(response.json().type);
      return gameDetailSchema.parse(response.json());
    },
  };
};

const setup = async (
  start = () => createEngine(browserStockfish().transport, options),
) => {
  const app = await server();
  apps = [...apps, app];
  const http = httpOver(app);
  return { api: createHostedApi({ engine: createEngineProvider(start), http }), http };
};

describe("hosted api", () => {
  it("analyzes a game in the browser and the server accepts the review", async () => {
    const { api, http } = await setup();

    const queued = await api.analyzeGame(PLAYER, uuid, false);
    await api.idle();
    const stored = await http.fetchGame(PLAYER, uuid);

    expect(queued.analysis).toMatchObject({ depth: 12, error: null });
    expect(stored.review).toMatchObject({ engine: "Stockfish 19 WASM", depth: 12 });
    expect(stored.review?.moves).toHaveLength(7);
  });

  it("queues the latest unanalyzed games once", async () => {
    const { api, http } = await setup();

    const first = await api.analyzeLatest(PLAYER, 5);
    await api.idle();
    const second = await api.analyzeLatest(PLAYER, 5);

    expect(first).toEqual({ queued: 1 });
    expect(second).toEqual({ queued: 0 });
    expect((await http.fetchGame(PLAYER, uuid)).review).not.toBeNull();
  });

  it("reports a missing engine in the analysis status", async () => {
    const { api } = await setup(async () => err("not-found"));

    await api.analyzeGame(PLAYER, uuid, false);
    await api.idle();
    const detail = await api.fetchGame(PLAYER, uuid);

    expect(detail.analysis).toMatchObject({
      state: "failed",
      error: "urn:chess-review:engine-missing",
    });
  });

  it("evaluates an explored position in the browser", async () => {
    const { api } = await setup();

    const evaluation = await api.evaluatePosition(new Chess().fen());

    expect(evaluation).toMatchObject({ depth: 14, bestUci: "a2a3" });
  });
});
