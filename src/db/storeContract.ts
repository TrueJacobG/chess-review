import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { GameReview } from "../analysis/types.ts";
import { game } from "../testing/fixtures.ts";
import type { GameStore } from "./gameStore.ts";
import type { Stores } from "./openStores.ts";
import type { ReviewStore } from "./reviewStore.ts";

const fetchedAt = new Date("2024-03-15T10:00:00.000Z");
const analyzedAt = new Date("2026-12-09T20:00:00.000Z");
const device = "device-a";
const otherDevice = "device-b";

const review = (): GameReview => ({
  moves: [
    {
      ply: 1,
      color: "w",
      san: "e4",
      uci: "e2e4",
      fenBefore: "start",
      fenAfter: "after",
      clockSeconds: 598.7,
      scoreBefore: { kind: "cp", value: 20 },
      scoreAfter: { kind: "mate", value: -2 },
      whiteWinBefore: 51.2,
      whiteWinAfter: 0,
      bestUci: "d2d4",
      bestPv: ["d2d4", "d7d5"],
      winDrop: 51.2,
      accuracy: 3.5,
      classification: "blunder",
    },
  ],
  accuracy: { white: 3.5, black: null },
});

export const describeStores = (open: () => Promise<Stores>) => {
  let stores: Stores;

  describe("game store", () => {
    let store: GameStore;

    beforeEach(async () => {
      stores = await open();
      store = stores.games;
    });
    afterEach(() => stores.close());

    it("round-trips a game for the player who took part in it", async () => {
      const played = game({ accuracies: { white: 90, black: 70 } });

      await store.saveMonth("player", "2024-01", [played], fetchedAt);

      expect(await store.listGames("player")).toEqual([played]);
    });

    it("matches the player case-insensitively on either side", async () => {
      await store.saveMonth("opponent", "2024-01", [game()], fetchedAt);

      expect(await store.listGames("OPPONENT")).toHaveLength(1);
      expect(await store.listGames("someone-else")).toEqual([]);
    });

    it("lists games oldest first", async () => {
      const later = game({ uuid: "b", playedAt: "2024-01-02T00:00:00.000Z" });
      const earlier = game({ uuid: "a", playedAt: "2024-01-01T00:00:00.000Z" });

      await store.saveMonth("opponent", "2024-01", [later, earlier], fetchedAt);

      expect((await store.listGames("opponent")).map((g) => g.uuid)).toEqual(["a", "b"]);
    });

    it("updates a game in place when it is saved again", async () => {
      await store.saveMonth("opponent", "2024-01", [game()], fetchedAt);

      await store.saveMonth(
        "opponent",
        "2024-01",
        [game({ accuracies: { white: 88.1, black: 64.2 } })],
        fetchedAt,
      );

      const games = await store.listGames("opponent");
      expect(games).toHaveLength(1);
      expect(games[0]?.accuracies).toEqual({ white: 88.1, black: 64.2 });
    });

    it("records when each month was synced, per player", async () => {
      await store.saveMonth("opponent", "2024-01", [], fetchedAt);

      expect(await store.syncedMonths("opponent")).toEqual(
        new Map([["2024-01", fetchedAt]]),
      );
      expect(await store.syncedMonths("someone-else")).toEqual(new Map());
    });

    it("saves a month with more games than one insert batch", async () => {
      const many = Array.from({ length: 1200 }, (_, index) =>
        game({ uuid: `bulk-${String(index).padStart(4, "0")}` }),
      );

      await store.saveMonth("player", "2024-01", many, fetchedAt);

      expect(await store.listGames("player")).toHaveLength(1200);
    });

    it("moves the synced time forward when a month is saved again", async () => {
      const later = new Date("2024-04-01T00:00:00.000Z");
      await store.saveMonth("opponent", "2024-01", [], fetchedAt);

      await store.saveMonth("opponent", "2024-01", [], later);

      expect((await store.syncedMonths("opponent")).get("2024-01")).toEqual(later);
    });
  });

  describe("game store lookups", () => {
    const at = (iso: string) => new Date(iso);
    let store: GameStore;

    beforeEach(async () => {
      stores = await open();
      store = stores.games;
    });
    afterEach(() => stores.close());

    it("finds a game by uuid and answers null for an unknown one", async () => {
      await store.saveMonth("player", "2024-01", [game()], fetchedAt);

      expect(await store.getGame(game().uuid)).toEqual(game());
      expect(await store.getGame("nope")).toBeNull();
    });

    it("lists synced players, most recently active first, with their game counts", async () => {
      await store.saveMonth(
        "player",
        "2024-01",
        [game()],
        at("2024-03-01T00:00:00.000Z"),
      );
      await store.saveMonth(
        "rival",
        "2024-01",
        [
          game({ uuid: "r1", white: { username: "Rival", rating: 1, result: "win" } }),
          game({
            uuid: "r2",
            white: { username: "Other", rating: 1, result: "win" },
            black: { username: "Rival", rating: 1, result: "lose" },
          }),
        ],
        at("2024-02-01T00:00:00.000Z"),
      );
      await store.touchPlayer(device, "player", at("2024-03-01T00:00:00.000Z"));
      await store.touchPlayer(device, "rival", at("2024-02-01T00:00:00.000Z"));
      await stores.reviews.saveReview(
        device,
        "r1",
        { moves: [], accuracy: { white: null, black: null } },
        { engine: "Fake", depth: 12, analyzedAt: at("2024-04-01T00:00:00.000Z") },
      );

      const recent = await store.recentPlayers(device, 10);

      expect(recent).toEqual([
        { username: "Rival", games: 2, lastActiveAt: at("2024-04-01T00:00:00.000Z") },
        { username: "Player", games: 1, lastActiveAt: at("2024-03-01T00:00:00.000Z") },
      ]);
    });

    it("limits the recent players list", async () => {
      await store.saveMonth("player", "2024-01", [game()], fetchedAt);
      await store.touchPlayer(device, "player", fetchedAt);
      await store.touchPlayer(device, "opponent", fetchedAt);

      expect(await store.recentPlayers(device, 1)).toHaveLength(1);
    });

    it("lists only the players this device looked up", async () => {
      await store.saveMonth("player", "2024-01", [game()], fetchedAt);
      await store.touchPlayer(device, "player", fetchedAt);

      expect(await store.recentPlayers(otherDevice, 10)).toEqual([]);
    });

    it("keeps the latest time a device looked up a player", async () => {
      const later = at("2024-05-01T00:00:00.000Z");
      await store.saveMonth("player", "2024-01", [game()], fetchedAt);
      await store.touchPlayer(device, "player", later);
      await store.touchPlayer(device, "player", fetchedAt);

      expect(await store.recentPlayers(device, 10)).toEqual([
        { username: "Player", games: 1, lastActiveAt: later },
      ]);
    });

    it("ignores another device's reviews when ranking recent players", async () => {
      await store.saveMonth("player", "2024-01", [game()], fetchedAt);
      await store.touchPlayer(device, "player", fetchedAt);
      await stores.reviews.saveReview(
        otherDevice,
        game().uuid,
        { moves: [], accuracy: { white: null, black: null } },
        { engine: "Fake", depth: 12, analyzedAt },
      );

      expect(await store.recentPlayers(device, 10)).toEqual([
        { username: "Player", games: 1, lastActiveAt: fetchedAt },
      ]);
    });
  });

  describe("review store", () => {
    let reviews: ReviewStore;

    beforeEach(async () => {
      stores = await open();
      await stores.games.saveMonth("opponent", "2024-01", [game()], analyzedAt);
      reviews = stores.reviews;
    });
    afterEach(() => stores.close());

    it("round-trips a review with its engine settings", async () => {
      await reviews.saveReview(device, game().uuid, review(), {
        engine: "Stockfish 19",
        depth: 18,
        analyzedAt,
      });

      expect(await reviews.getReview(device, game().uuid)).toEqual({
        review: review(),
        engine: "Stockfish 19",
        depth: 18,
        analyzedAt,
      });
    });

    it("returns null for a game that was never analyzed", async () => {
      expect(await reviews.getReview(device, game().uuid)).toBeNull();
    });

    it("replaces the previous review when a game is analyzed again", async () => {
      await reviews.saveReview(device, game().uuid, review(), {
        engine: "Stockfish 18",
        depth: 12,
        analyzedAt,
      });
      const deeper = { ...review(), accuracy: { white: 80, black: 70 } };

      await reviews.saveReview(device, game().uuid, deeper, {
        engine: "Stockfish 19",
        depth: 18,
        analyzedAt,
      });

      expect(await reviews.getReview(device, game().uuid)).toMatchObject({
        review: { accuracy: { white: 80, black: 70 }, moves: review().moves },
        engine: "Stockfish 19",
        depth: 18,
      });
    });

    it("lists which games are analyzed and how deeply", async () => {
      await reviews.saveReview(device, game().uuid, review(), {
        engine: "Stockfish 19",
        depth: 18,
        analyzedAt,
      });

      expect(await reviews.reviewedGames(device)).toEqual(
        new Map([[game().uuid, { depth: 18, analyzedAt, accuracy: review().accuracy }]]),
      );
    });

    it("keeps each device's review of the same game apart", async () => {
      await reviews.saveReview(device, game().uuid, review(), {
        engine: "Stockfish 19",
        depth: 18,
        analyzedAt,
      });
      const other = { ...review(), accuracy: { white: 10, black: 20 } };
      await reviews.saveReview(otherDevice, game().uuid, other, {
        engine: "Stockfish 19",
        depth: 12,
        analyzedAt,
      });

      expect(await reviews.getReview(device, game().uuid)).toMatchObject({
        depth: 18,
        review: review(),
      });
      expect(await reviews.getReview(otherDevice, game().uuid)).toMatchObject({
        depth: 12,
        review: other,
      });
      expect(await reviews.getReview("device-c", game().uuid)).toBeNull();
      expect([...(await reviews.reviewedGames(otherDevice)).values()]).toEqual([
        { depth: 12, analyzedAt, accuracy: other.accuracy },
      ]);
    });
  });
};
