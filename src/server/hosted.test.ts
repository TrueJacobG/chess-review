import { afterEach, describe, expect, it } from "vitest";
import { createEventStore } from "../db/eventStore.ts";
import { createGameStore } from "../db/gameStore.ts";
import { openDb } from "../db/open.ts";
import { createReviewStore } from "../db/reviewStore.ts";
import { createEngineProvider } from "../engine/engineProvider.ts";
import { err, ok } from "../result.ts";
import type { EngineLineDto, ReviewUpload } from "../shared/api.ts";
import { game } from "../testing/fixtures.ts";
import { createApp } from "./app.ts";

const pgn = '[Event "x"]\n\n1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0';
const HOUR = 60 * 60 * 1000;
const DEVICE_A = "0b5c1e2a-7d3f-4a8e-9c61-2f4d8b7a9e10";
const DEVICE_B = "6a1f9c3e-2b7d-4e5a-8f90-1c3b5d7e9a24";
const base = "/api/players/chesscom/Player";
const uuid = game().uuid;

const clock = () => {
  let at = Date.parse("2026-12-09T20:00:00.000Z");
  return { now: () => new Date(at), advance: (ms: number) => (at += ms) };
};

const even = (best: string): EngineLineDto => ({
  score: { kind: "cp", value: 0 },
  pv: [best],
});

const upload = (): ReviewUpload => ({
  engine: "Stockfish 19 WASM",
  depth: 16,
  positions: [
    ...["e2e4", "e7e5", "d1h5", "b8c6", "f1c4", "g8f6", "h5f7"].map(even),
    null,
  ],
});

const cookieOf = (device: string) => ({ cookie: `chess_review_device=${device}` });

const build = async (mode: "hosted" | "local" = "hosted", proxySecret?: string) => {
  const time = clock();
  const db = openDb(":memory:");
  const games = createGameStore(db);
  await games.saveMonth(
    { site: "chesscom", username: "player" },
    "2023-11",
    [game({ pgn })],
    time.now(),
  );
  const ids = [DEVICE_A, DEVICE_B];
  const events = createEventStore(db);
  const app = createApp({
    games,
    reviews: createReviewStore(db),
    engine: createEngineProvider(async () => err("not-found")),
    depth: 18,
    now: time.now,
    sync: async () => ok({ monthsFetched: 0, gamesStored: 0, gamesSkipped: 0 }),
    ...(mode === "hosted"
      ? {
          hosted: {
            newDeviceId: () => ids.shift() ?? "spent",
            proxySecret: proxySecret ?? null,
            events,
          },
        }
      : {}),
  });
  return { app, time, events };
};

type TestApp = Awaited<ReturnType<typeof build>>["app"];
let opened: TestApp[] = [];
const open = async (mode?: "hosted" | "local", proxySecret?: string) => {
  const built = await build(mode, proxySecret);
  opened = [...opened, built.app];
  return built;
};
afterEach(async () => {
  await Promise.all(opened.map((app) => app.close()));
  opened = [];
});

describe("usage events", () => {
  it("records an event under the visitor's device", async () => {
    const { app, events } = await open();

    const response = await app.inject({
      method: "POST",
      url: "/api/events",
      headers: cookieOf(DEVICE_B),
      payload: { name: "page_view", page: "player" },
    });

    expect(response.statusCode).toBe(204);
    expect(await events.list()).toEqual([
      {
        deviceId: DEVICE_B,
        name: "page_view",
        page: "player",
        at: "2026-12-09T20:00:00.000Z",
      },
    ]);
  });

  it.each([
    ["an unknown name", { name: "clicked", page: "home" }],
    ["an extra field", { name: "page_view", page: "player", username: "someone" }],
  ])("rejects an event with %s", async (_case, payload) => {
    const { app, events } = await open();

    const response = await app.inject({ method: "POST", url: "/api/events", payload });

    expect(response.statusCode).toBe(400);
    expect(await events.list()).toEqual([]);
  });

  it("counts events apart from the read limit", async () => {
    const { app } = await open();
    const post = () =>
      app.inject({
        method: "POST",
        url: "/api/events",
        headers: cookieOf(DEVICE_A),
        payload: { name: "page_view", page: "home" },
      });
    for (let sent = 0; sent < 600; sent += 1) await post();

    const read = await app.inject({ url: "/api/players", headers: cookieOf(DEVICE_A) });

    expect((await post()).statusCode).toBe(429);
    expect(read.statusCode).toBe(200);
  });

  it("collects nothing in local mode", async () => {
    const { app, events } = await open("local");

    const response = await app.inject({
      method: "POST",
      url: "/api/events",
      payload: { name: "page_view", page: "home" },
    });

    expect(response.statusCode).toBe(404);
    expect(await events.list()).toEqual([]);
  });
});

describe("hosted mode", () => {
  it("tells the web client which mode the server runs in", async () => {
    const hosted = await open();
    const local = await open("local");

    const hostedConfig = await hosted.app.inject({ url: "/api/config" });
    const localConfig = await local.app.inject({ url: "/api/config" });

    expect(hostedConfig.json()).toEqual({ mode: "hosted" });
    expect(localConfig.json()).toEqual({ mode: "local" });
  });

  it("gives a new visitor a long-lived device cookie", async () => {
    const { app } = await open();

    const response = await app.inject({ url: "/api/players" });

    expect(response.headers["set-cookie"]).toBe(
      `chess_review_device=${DEVICE_A}; Path=/; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax`,
    );
  });

  it("keeps a valid device cookie and replaces a forged one", async () => {
    const { app } = await open();

    const kept = await app.inject({ url: "/api/players", headers: cookieOf(DEVICE_B) });
    const forged = await app.inject({
      url: "/api/players",
      headers: cookieOf("x; drop"),
    });

    expect(kept.headers["set-cookie"]).toBeUndefined();
    expect(forged.headers["set-cookie"]).toContain(`chess_review_device=${DEVICE_A}`);
  });

  it("isolates recent players by device", async () => {
    const { app } = await open();
    await app.inject({
      method: "POST",
      url: `${base}/sync`,
      headers: cookieOf(DEVICE_A),
    });

    const mine = await app.inject({ url: "/api/players", headers: cookieOf(DEVICE_A) });
    const theirs = await app.inject({ url: "/api/players", headers: cookieOf(DEVICE_B) });

    expect(mine.json().players).toHaveLength(1);
    expect(theirs.json().players).toEqual([]);
  });

  it("sets no cookie on static files, so a shared cache never hands out a device", async () => {
    const { app } = await open();

    const response = await app.inject({ url: "/engine/stockfish-19.js" });

    expect(response.headers["set-cookie"]).toBeUndefined();
  });

  it("sets no cookie in local mode", async () => {
    const { app } = await open("local");

    const response = await app.inject({ url: "/api/players" });

    expect(response.headers["set-cookie"]).toBeUndefined();
  });

  it("sends the cross-origin isolation headers the threaded engine needs", async () => {
    const hosted = await open();
    const local = await open("local");

    const response = await hosted.app.inject({ url: "/api/config" });
    const localResponse = await local.app.inject({ url: "/api/config" });

    expect(response.headers["cross-origin-opener-policy"]).toBe("same-origin");
    expect(response.headers["cross-origin-embedder-policy"]).toBe("require-corp");
    expect(localResponse.headers["cross-origin-opener-policy"]).toBeUndefined();
  });

  it("never runs Stockfish on the server", async () => {
    const { app } = await open();

    const evaluate = await app.inject({
      method: "POST",
      url: "/api/engine/evaluate",
      payload: { fen: "8/8/8/8/8/8/8/8 w - - 0 1" },
    });
    const analyze = await app.inject({
      method: "POST",
      url: `${base}/games/${uuid}/analyze`,
    });
    const batch = await app.inject({ method: "POST", url: `${base}/analyze?last=5` });

    expect([evaluate.statusCode, analyze.statusCode, batch.statusCode]).toEqual([
      404, 404, 404,
    ]);
  });
});

describe("hosted review upload", () => {
  const send = (app: TestApp, payload: unknown, device = DEVICE_A) =>
    app.inject({
      method: "POST",
      url: `${base}/games/${uuid}/review`,
      headers: { ...cookieOf(device), "content-type": "application/json" },
      payload: JSON.stringify(payload),
    });

  it("builds and stores the review for the uploading device only", async () => {
    const { app } = await open();

    const response = await send(app, upload());
    const other = await app.inject({
      url: `${base}/games/${uuid}`,
      headers: cookieOf(DEVICE_B),
    });

    expect(response.statusCode).toBe(200);
    expect(response.json().review).toMatchObject({
      engine: "Stockfish 19 WASM",
      depth: 16,
    });
    expect(response.json().review.moves).toHaveLength(7);
    expect(other.json().review).toBeNull();
  });

  it("rejects evals that do not fit the game", async () => {
    const { app } = await open();

    const response = await send(app, {
      ...upload(),
      positions: upload().positions.slice(1),
    });

    expect(response.statusCode).toBe(400);
    expect(response.json().type).toBe("urn:chess-review:invalid-review");
  });

  it("rejects a malformed body", async () => {
    const { app } = await open();

    const response = await send(app, { engine: "x", depth: 99, positions: [] });

    expect(response.statusCode).toBe(400);
    expect(response.json().type).toBe("urn:chess-review:invalid-review");
  });

  it("answers 404 for a game the player did not play", async () => {
    const { app } = await open();

    const response = await app.inject({
      method: "POST",
      url: `/api/players/chesscom/Someone/games/${uuid}/review`,
      headers: { ...cookieOf(DEVICE_A), "content-type": "application/json" },
      payload: JSON.stringify(upload()),
    });

    expect(response.statusCode).toBe(404);
  });
});

describe("hosted limits", () => {
  const sync = (app: TestApp, ip: string) =>
    app.inject({
      method: "POST",
      url: `${base}/sync`,
      headers: { ...cookieOf(DEVICE_A), "cf-connecting-ip": ip },
    });

  it("allows 30 syncs per address per hour, then answers 429 until the hour is over", async () => {
    const { app, time } = await open();
    for (let count = 0; count < 30; count += 1) await sync(app, "203.0.113.7");

    const refused = await sync(app, "203.0.113.7");
    const otherAddress = await sync(app, "203.0.113.8");
    time.advance(HOUR);
    const later = await sync(app, "203.0.113.7");

    expect(refused.statusCode).toBe(429);
    expect(refused.json().type).toBe("urn:chess-review:rate-limited");
    expect(otherAddress.statusCode).toBe(200);
    expect(later.statusCode).toBe(200);
  });
});

describe("hosted behind a proxy", () => {
  const SECRET = "p".repeat(40);
  const viaProxy = (ip: string) => ({
    ...cookieOf(DEVICE_A),
    "x-chess-proxy-secret": SECRET,
    "x-chess-client-ip": ip,
  });

  it("refuses requests that did not come through the proxy", async () => {
    const { app } = await open("hosted", SECRET);

    const direct = await app.inject({ url: "/api/config" });
    const wrong = await app.inject({
      url: "/",
      headers: { "x-chess-proxy-secret": "q".repeat(40) },
    });

    expect([direct.statusCode, wrong.statusCode]).toEqual([403, 403]);
    expect(direct.json().type).toBe("urn:chess-review:forbidden");
  });

  it("serves requests that carry the secret", async () => {
    const { app } = await open("hosted", SECRET);

    const response = await app.inject({
      url: "/api/config",
      headers: viaProxy("203.0.113.7"),
    });

    expect(response.statusCode).toBe(200);
  });

  it("rate-limits by the address the proxy reports", async () => {
    const { app } = await open("hosted", SECRET);
    const sync = (ip: string) =>
      app.inject({ method: "POST", url: `${base}/sync`, headers: viaProxy(ip) });
    for (let count = 0; count < 30; count += 1) await sync("203.0.113.7");

    const refused = await sync("203.0.113.7");
    const otherVisitor = await sync("203.0.113.8");

    expect(refused.statusCode).toBe(429);
    expect(otherVisitor.statusCode).toBe(200);
  });
});
