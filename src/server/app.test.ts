import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createGameStore } from "../db/gameStore.ts";
import { openDb } from "../db/open.ts";
import { createReviewStore } from "../db/reviewStore.ts";
import { createEngineProvider } from "../engine/engineProvider.ts";
import type { Engine, EngineError } from "../engine/types.ts";
import { err, ok } from "../result.ts";
import { game, moveOf } from "../testing/fixtures.ts";
import { createApp } from "./app.ts";

const pgn = '[Event "x"]\n\n1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0';
const now = () => new Date("2026-12-09T20:00:00.000Z");

const steadyEngine: Engine = {
  name: "Fake 1",
  analyze: async () =>
    ok({
      lines: [{ multipv: 1, depth: 18, score: { kind: "cp", value: 0 }, pv: ["e2e4"] }],
    }),
  close: () => {},
};

const build = async (options: { engine?: EngineError; syncError?: "not-found" } = {}) => {
  const synced: string[] = [];
  const db = openDb(":memory:");
  const games = createGameStore(db);
  await games.saveMonth(
    { site: "chesscom", username: "player" },
    "2023-11",
    [game({ pgn }), game({ uuid: "newer", playedAt: "2024-02-01T00:00:00.000Z", pgn })],
    now(),
  );
  const engine = createEngineProvider(async () =>
    options.engine ? err(options.engine) : ok(steadyEngine),
  );
  const reviews = createReviewStore(db);
  const app = createApp({
    games,
    reviews,
    engine,
    depth: 18,
    now,
    sync: async ({ username }) => {
      synced.push(username);
      return options.syncError
        ? err(options.syncError)
        : ok({ monthsFetched: 2, gamesStored: 5, gamesSkipped: 1 });
    },
  });
  return { app: Object.assign(app, { synced }), reviews };
};

type TestApp = Awaited<ReturnType<typeof build>>["app"];

const base = "/api/players/chesscom/Player";

describe("api", () => {
  let app: TestApp;

  beforeEach(async () => {
    ({ app } = await build());
  });
  afterEach(() => app.close());

  it("lists games newest first with the player's view", async () => {
    const response = await app.inject({ method: "GET", url: `${base}/games` });

    const body = response.json();
    expect(response.statusCode).toBe(200);
    expect(body.username).toBe("player");
    expect(body).toMatchObject({ total: 2, nextOffset: null });
    expect(body.games.map((g: { uuid: string }) => g.uuid)).toEqual([
      "newer",
      game().uuid,
    ]);
    expect(body.games[0]).toMatchObject({
      color: "w",
      opponent: "Opponent",
      analyzed: false,
    });
  });

  it("returns a game without a review before analysis", async () => {
    const response = await app.inject({
      method: "GET",
      url: `${base}/games/${game().uuid}`,
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ game: { uuid: game().uuid }, review: null });
  });

  it("answers 404 problem details for an unknown game", async () => {
    const response = await app.inject({ method: "GET", url: `${base}/games/nope` });

    expect(response.statusCode).toBe(404);
    expect(response.headers["content-type"]).toContain("application/problem+json");
    expect(response.json()).toMatchObject({ type: "urn:chess-review:game-not-found" });
  });

  it("queues a quick analysis and then serves the stored review", async () => {
    const queued = await app.inject({
      method: "POST",
      url: `${base}/games/${game().uuid}/analyze`,
    });
    await app.analysisIdle();
    const fetched = await app.inject({
      method: "GET",
      url: `${base}/games/${game().uuid}`,
    });

    expect(queued.statusCode).toBe(200);
    expect(queued.json()).toMatchObject({
      review: null,
      analysis: { depth: 12 },
      game: { analysis: expect.any(String) },
      depths: { quick: 12, deep: 18 },
    });
    expect(queued.json().line).toHaveLength(7);
    expect(fetched.json()).toMatchObject({
      review: { engine: "Fake 1", depth: 12 },
      analysis: null,
    });
    expect(fetched.json().review.moves).toHaveLength(7);
    const listed = await app.inject({ method: "GET", url: `${base}/games` });
    expect(
      listed.json().games.find((g: { uuid: string }) => g.uuid === game().uuid),
    ).toMatchObject({
      analyzed: true,
    });
  });

  it("re-runs an analyzed game deeper only when asked", async () => {
    const url = `${base}/games/${game().uuid}/analyze`;
    await app.inject({ method: "POST", url });
    await app.analysisIdle();

    const again = await app.inject({ method: "POST", url });
    const deeper = await app.inject({ method: "POST", url: `${url}?depth=deep` });
    await app.analysisIdle();
    const fetched = await app.inject({
      method: "GET",
      url: `${base}/games/${game().uuid}`,
    });

    expect(again.json().analysis).toBeNull();
    expect(deeper.json().analysis).toMatchObject({ depth: 18 });
    expect(fetched.json().review.depth).toBe(18);
  });

  it("queues the newest unanalyzed games in a batch", async () => {
    const response = await app.inject({ method: "POST", url: `${base}/analyze?last=1` });
    await app.analysisIdle();
    const listed = await app.inject({ method: "GET", url: `${base}/games` });

    expect(response.json()).toEqual({ queued: 1 });
    expect(listed.json().games.map((g: { analyzed: boolean }) => g.analyzed)).toEqual([
      true,
      false,
    ]);
  });

  it("rejects a batch that is too large", async () => {
    const response = await app.inject({
      method: "POST",
      url: `${base}/analyze?last=500`,
    });

    expect(response.statusCode).toBe(400);
  });

  it("answers 404 when analyzing an unknown game", async () => {
    const response = await app.inject({
      method: "POST",
      url: `${base}/games/nope/analyze`,
    });

    expect(response.statusCode).toBe(404);
  });

  it("reports stats that include analyzed games", async () => {
    await app.inject({ method: "POST", url: `${base}/games/${game().uuid}/analyze` });
    await app.analysisIdle();

    const response = await app.inject({ method: "GET", url: `${base}/stats` });

    expect(response.statusCode).toBe(200);
    expect(response.json().totals).toMatchObject({ games: 2, analyzed: 1 });
    expect(response.json().phases).toHaveLength(3);
  });

  it("serves the player's mistakes as puzzles", async () => {
    const { app, reviews } = await build();
    const blunder = moveOf({
      ply: 3,
      san: "Qh5",
      uci: "d1h5",
      bestUci: "g1f3",
      classification: "blunder",
    });
    await reviews.saveReview(
      "local",
      game().uuid,
      { moves: [moveOf(), blunder], accuracy: { white: 70, black: 90 } },
      { engine: "Fake 1", depth: 18, analyzedAt: now() },
    );

    const response = await app.inject({ method: "GET", url: `${base}/puzzles` });

    expect(response.statusCode).toBe(200);
    expect(response.json().puzzles).toEqual([
      expect.objectContaining({ gameUuid: game().uuid, ply: 3, bestUci: "g1f3" }),
    ]);
    await app.close();
  });

  it("walks the player's openings move by move", async () => {
    const first = await app.inject({ url: `${base}/openings?color=w` });
    const next = await app.inject({ url: `${base}/openings?color=w&moves=e4,e5` });

    expect(first.json()).toEqual({
      games: 2,
      moves: [{ san: "e4", games: 2, wins: 2, draws: 0, losses: 0 }],
    });
    expect(next.json().moves.map((move: { san: string }) => move.san)).toEqual(["Qh5"]);
  });

  it.each([
    ["a path that is not moves", "moves=e4,<script>"],
    ["an unknown color", "color=x"],
  ])("rejects %s", async (_case, query) => {
    const response = await app.inject({ url: `${base}/openings?${query}` });

    expect(response.statusCode).toBe(400);
  });

  it("accepts promotions and long castling in the path", async () => {
    const response = await app.inject({
      url: `${base}/openings?color=b&moves=exd8%3DQ%2B,O-O-O%23`,
    });

    expect(response.json()).toEqual({ games: 0, moves: [] });
  });

  it("returns the sync summary", async () => {
    const response = await app.inject({ method: "POST", url: `${base}/sync` });

    expect(response.json()).toEqual({
      monthsFetched: 2,
      gamesStored: 5,
      gamesSkipped: 1,
    });
  });
});

describe("players api", () => {
  it("lists the players this device synced", async () => {
    const { app } = await build();
    await app.inject({ method: "POST", url: `${base}/sync` });

    const response = await app.inject({ method: "GET", url: "/api/players" });

    expect(response.json()).toEqual({
      players: [
        {
          site: "chesscom",
          username: "Player",
          games: 2,
          lastActiveAt: now().toISOString(),
        },
      ],
    });
    await app.close();
  });

  it("pages and filters a player's games", async () => {
    const { app } = await build();

    const response = await app.inject({
      method: "GET",
      url: `${base}/games?limit=1&analyzed=no`,
    });

    expect(response.json()).toMatchObject({
      games: [{ uuid: "newer" }],
      total: 2,
      nextOffset: 1,
    });
    await app.close();
  });

  it("rejects invalid filters", async () => {
    const { app } = await build();

    const response = await app.inject({ method: "GET", url: `${base}/games?limit=0` });

    expect(response.statusCode).toBe(400);
    await app.close();
  });

  it("rejects an invalid username", async () => {
    const { app } = await build();

    const response = await app.inject({
      method: "GET",
      url: "/api/players/chesscom/a/games",
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ type: "urn:chess-review:invalid-username" });
    await app.close();
  });

  it("rejects an unknown site", async () => {
    const { app } = await build();

    const response = await app.inject({
      method: "GET",
      url: "/api/players/fics/player/games",
    });

    expect(response.statusCode).toBe(400);
    await app.close();
  });

  it("keeps a player's games to the site they were synced from", async () => {
    const { app } = await build();

    const response = await app.inject({
      method: "GET",
      url: "/api/players/lichess/player/games",
    });

    expect(response.json()).toMatchObject({ total: 0 });
    await app.close();
  });

  it("does not show a chess.com game through the same name on Lichess", async () => {
    const { app } = await build();

    const response = await app.inject({
      method: "GET",
      url: `/api/players/lichess/player/games/${game().uuid}`,
    });

    expect(response.statusCode).toBe(404);
    await app.close();
  });

  it("does not show a game through a player who did not play it", async () => {
    const { app } = await build();

    const response = await app.inject({
      method: "GET",
      url: `/api/players/chesscom/someone/games/${game().uuid}`,
    });

    expect(response.statusCode).toBe(404);
    await app.close();
  });

  it("syncs a player at most once per interval unless forced", async () => {
    const { app } = await build();

    await app.inject({ method: "POST", url: `${base}/sync` });
    await app.inject({ method: "POST", url: `${base}/sync` });
    await app.inject({ method: "POST", url: `${base}/sync?force=true` });

    expect(app.synced).toEqual(["player", "player"]);
    await app.close();
  });
});

describe("api failures", () => {
  it("reports a missing Stockfish on the game's analysis status", async () => {
    const { app } = await build({ engine: "not-found" });

    await app.inject({ method: "POST", url: `${base}/games/${game().uuid}/analyze` });
    await app.analysisIdle();
    const response = await app.inject({
      method: "GET",
      url: `${base}/games/${game().uuid}`,
    });

    expect(response.json().analysis).toMatchObject({
      state: "failed",
      error: "urn:chess-review:engine-missing",
    });
    await app.close();
  });

  it("maps an unknown chess.com user to 404 on sync", async () => {
    const { app } = await build({ syncError: "not-found" });

    const response = await app.inject({ method: "POST", url: `${base}/sync` });

    expect(response.statusCode).toBe(404);
    await app.close();
  });

  describe("evaluate", () => {
    let app: TestApp;
    beforeEach(async () => {
      ({ app } = await build());
    });
    afterEach(() => app.close());
    const afterE4 = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";
    const mated = "rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3";
    const evaluate = (target: TestApp, fen: string) =>
      target.inject({ method: "POST", url: "/api/engine/evaluate", payload: { fen } });

    it("returns white's view, the best move and the quick depth", async () => {
      const response = await evaluate(app, afterE4);

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({
        whiteWin: 50,
        score: { kind: "cp", value: 0 },
        bestUci: "e2e4",
        pv: ["e2e4"],
        depth: 14,
      });
    });

    it("scores a finished game without a best move", async () => {
      const response = await evaluate(app, mated);

      expect(response.json()).toMatchObject({ whiteWin: 0, bestUci: null, pv: [] });
    });

    it("rejects an invalid position", async () => {
      const response = await evaluate(app, "8/8/8/8 w - - 0 1");

      expect(response.statusCode).toBe(400);
      expect(response.json().type).toBe("urn:chess-review:invalid-fen");
    });

    it("rejects a missing body", async () => {
      const response = await app.inject({ method: "POST", url: "/api/engine/evaluate" });

      expect(response.statusCode).toBe(400);
    });

    it("reports a missing engine", async () => {
      const { app: missing } = await build({ engine: "not-found" });

      const response = await evaluate(missing, afterE4);

      expect(response.statusCode).toBe(503);
      expect(response.json().type).toBe("urn:chess-review:engine-missing");
      await missing.close();
    });
  });
});
