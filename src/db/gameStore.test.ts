import { beforeEach, describe, expect, it } from "vitest";
import { game } from "../testing/fixtures.ts";
import { createGameStore, type GameStore } from "./gameStore.ts";
import { openDb } from "./open.ts";
import { createReviewStore } from "./reviewStore.ts";

const fetchedAt = new Date("2024-03-15T10:00:00.000Z");

describe("game store", () => {
  let store: GameStore;

  beforeEach(() => {
    store = createGameStore(openDb(":memory:"));
  });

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

  it("moves the synced time forward when a month is saved again", async () => {
    const later = new Date("2024-04-01T00:00:00.000Z");
    await store.saveMonth("opponent", "2024-01", [], fetchedAt);

    await store.saveMonth("opponent", "2024-01", [], later);

    expect((await store.syncedMonths("opponent")).get("2024-01")).toEqual(later);
  });
});

describe("game store lookups", () => {
  const at = (iso: string) => new Date(iso);

  it("finds a game by uuid and answers null for an unknown one", async () => {
    const store = createGameStore(openDb(":memory:"));
    await store.saveMonth("player", "2024-01", [game()], fetchedAt);

    expect(await store.getGame(game().uuid)).toEqual(game());
    expect(await store.getGame("nope")).toBeNull();
  });

  it("lists synced players, most recently active first, with their game counts", async () => {
    const db = openDb(":memory:");
    const store = createGameStore(db);
    await store.saveMonth("player", "2024-01", [game()], at("2024-03-01T00:00:00.000Z"));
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
    await createReviewStore(db).saveReview(
      "r1",
      { moves: [], accuracy: { white: null, black: null } },
      { engine: "Fake", depth: 12, analyzedAt: at("2024-04-01T00:00:00.000Z") },
    );

    const recent = await store.recentPlayers(10);

    expect(recent).toEqual([
      { username: "Rival", games: 2, lastActiveAt: at("2024-04-01T00:00:00.000Z") },
      { username: "Player", games: 1, lastActiveAt: at("2024-03-01T00:00:00.000Z") },
    ]);
  });

  it("limits the recent players list", async () => {
    const store = createGameStore(openDb(":memory:"));
    await store.saveMonth("player", "2024-01", [game()], fetchedAt);
    await store.saveMonth("opponent", "2024-01", [game()], fetchedAt);

    expect(await store.recentPlayers(1)).toHaveLength(1);
  });
});
