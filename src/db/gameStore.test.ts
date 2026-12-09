import { beforeEach, describe, expect, it } from "vitest";
import { game } from "../testing/fixtures.ts";
import { createGameStore, type GameStore } from "./gameStore.ts";
import { openDb } from "./open.ts";

const fetchedAt = new Date("2024-03-15T10:00:00.000Z");

describe("game store", () => {
  let store: GameStore;

  beforeEach(() => {
    store = createGameStore(openDb(":memory:"));
  });

  it("round-trips a game for the player who took part in it", () => {
    const played = game({ accuracies: { white: 90, black: 70 } });

    store.saveMonth("player", "2024-01", [played], fetchedAt);

    expect(store.listGames("player")).toEqual([played]);
  });

  it("matches the player case-insensitively on either side", () => {
    store.saveMonth("opponent", "2024-01", [game()], fetchedAt);

    expect(store.listGames("OPPONENT")).toHaveLength(1);
    expect(store.listGames("someone-else")).toEqual([]);
  });

  it("lists games oldest first", () => {
    const later = game({ uuid: "b", playedAt: "2024-01-02T00:00:00.000Z" });
    const earlier = game({ uuid: "a", playedAt: "2024-01-01T00:00:00.000Z" });

    store.saveMonth("opponent", "2024-01", [later, earlier], fetchedAt);

    expect(store.listGames("opponent").map((g) => g.uuid)).toEqual(["a", "b"]);
  });

  it("updates a game in place when it is saved again", () => {
    store.saveMonth("opponent", "2024-01", [game()], fetchedAt);

    store.saveMonth(
      "opponent",
      "2024-01",
      [game({ accuracies: { white: 88.1, black: 64.2 } })],
      fetchedAt,
    );

    const games = store.listGames("opponent");
    expect(games).toHaveLength(1);
    expect(games[0]?.accuracies).toEqual({ white: 88.1, black: 64.2 });
  });

  it("records when each month was synced, per player", () => {
    store.saveMonth("opponent", "2024-01", [], fetchedAt);

    expect(store.syncedMonths("opponent")).toEqual(new Map([["2024-01", fetchedAt]]));
    expect(store.syncedMonths("someone-else")).toEqual(new Map());
  });

  it("moves the synced time forward when a month is saved again", () => {
    const later = new Date("2024-04-01T00:00:00.000Z");
    store.saveMonth("opponent", "2024-01", [], fetchedAt);

    store.saveMonth("opponent", "2024-01", [], later);

    expect(store.syncedMonths("opponent").get("2024-01")).toEqual(later);
  });
});
