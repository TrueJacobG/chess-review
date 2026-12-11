import { beforeEach, describe, expect, it } from "vitest";
import { createGameStore, type GameStore } from "../db/gameStore.ts";
import { openDb } from "../db/open.ts";
import type { Player } from "../shared/player.ts";
import { fakeClient, game } from "../testing/fixtures.ts";
import { syncPlayer } from "./syncPlayer.ts";

const user = "player";
const player: Player = { site: "chesscom", username: user };
const at = (iso: string) => () => new Date(iso);

const games = {
  "2024-01": [game({ uuid: "jan", playedAt: "2024-01-10T12:00:00.000Z" })],
  "2024-02": [game({ uuid: "feb", playedAt: "2024-02-10T12:00:00.000Z" })],
  "2024-03": [game({ uuid: "mar", playedAt: "2024-03-10T12:00:00.000Z" })],
};

describe("syncPlayer", () => {
  let store: GameStore;

  beforeEach(() => {
    store = createGameStore(openDb(":memory:"));
  });

  it("fetches every month oldest first on a fresh database", async () => {
    const { client, calls } = fakeClient(games);

    const result = await syncPlayer(
      { source: client, store, now: at("2024-03-15T10:00:00.000Z") },
      player,
    );

    expect(calls).toEqual([`list:${user}`, "get:2024-01", "get:2024-02", "get:2024-03"]);
    expect(result).toEqual({
      ok: true,
      value: { monthsFetched: 3, gamesStored: 3, gamesSkipped: 0 },
    });
    expect(
      (await store.listGames({ site: "chesscom", username: user })).map((g) => g.uuid),
    ).toEqual(["jan", "feb", "mar"]);
  });

  it("skips months that were fetched after they were complete", async () => {
    await syncPlayer(
      { source: fakeClient(games).client, store, now: at("2024-03-15T10:00:00.000Z") },
      player,
    );
    const { client, calls } = fakeClient(games);

    const result = await syncPlayer(
      { source: client, store, now: at("2024-03-16T10:00:00.000Z") },
      player,
    );

    expect(calls).toEqual([`list:${user}`, "get:2024-03"]);
    expect(result.ok && result.value.monthsFetched).toBe(1);
  });

  it("refetches a month that was synced inside the late-game grace window", async () => {
    await syncPlayer(
      { source: fakeClient(games).client, store, now: at("2024-03-01T12:00:00.000Z") },
      player,
    );
    const { client, calls } = fakeClient(games);

    await syncPlayer(
      { source: client, store, now: at("2024-03-15T10:00:00.000Z") },
      player,
    );

    expect(calls).toEqual([`list:${user}`, "get:2024-02", "get:2024-03"]);
  });

  it("fetches only months that appeared since the last sync", async () => {
    await syncPlayer(
      { source: fakeClient(games).client, store, now: at("2024-03-15T10:00:00.000Z") },
      player,
    );
    const withApril = {
      ...games,
      "2024-04": [game({ uuid: "apr", playedAt: "2024-04-10T12:00:00.000Z" })],
    };
    const { client, calls } = fakeClient(withApril);

    await syncPlayer(
      { source: client, store, now: at("2024-04-20T10:00:00.000Z") },
      player,
    );

    expect(calls).toEqual([`list:${user}`, "get:2024-03", "get:2024-04"]);
  });

  it("does not duplicate games and picks up accuracies that appear later", async () => {
    await syncPlayer(
      { source: fakeClient(games).client, store, now: at("2024-03-15T10:00:00.000Z") },
      player,
    );
    const reviewed = {
      ...games,
      "2024-03": [
        game({
          uuid: "mar",
          playedAt: "2024-03-10T12:00:00.000Z",
          accuracies: { white: 93, black: 71 },
        }),
      ],
    };

    await syncPlayer(
      { source: fakeClient(reviewed).client, store, now: at("2024-03-16T10:00:00.000Z") },
      player,
    );

    const stored = await store.listGames({ site: "chesscom", username: user });
    expect(stored).toHaveLength(3);
    expect(stored.find((g) => g.uuid === "mar")?.accuracies).toEqual({
      white: 93,
      black: 71,
    });
  });

  it("counts skipped variants in the summary", async () => {
    const { client } = fakeClient(games, { skipped: { "2024-01": 2, "2024-03": 1 } });

    const result = await syncPlayer(
      { source: client, store, now: at("2024-03-15T10:00:00.000Z") },
      player,
    );

    expect(result.ok && result.value.gamesSkipped).toBe(3);
  });

  it("keeps finished months and resumes after a rate limit", async () => {
    const limited = fakeClient(games, { failOn: { "2024-02": "rate-limited" } });

    const first = await syncPlayer(
      { source: limited.client, store, now: at("2024-03-15T10:00:00.000Z") },
      player,
    );

    expect(first).toEqual({ ok: false, error: "rate-limited" });
    expect(limited.calls).toEqual([`list:${user}`, "get:2024-01", "get:2024-02"]);
    expect([
      ...(await store.syncedMonths({ site: "chesscom", username: user })).keys(),
    ]).toEqual(["2024-01"]);

    const resumed = fakeClient(games);
    await syncPlayer(
      { source: resumed.client, store, now: at("2024-03-16T10:00:00.000Z") },
      player,
    );

    expect(resumed.calls).toEqual([`list:${user}`, "get:2024-02", "get:2024-03"]);
  });

  it("reports progress for each month it fetches", async () => {
    const { client } = fakeClient(games);
    const progress: { month: string; games: number }[] = [];

    await syncPlayer(
      {
        source: client,
        store,
        now: at("2024-03-15T10:00:00.000Z"),
        onProgress: (event) => progress.push(event),
      },
      player,
    );

    expect(progress).toEqual([
      { month: "2024-01", games: 1 },
      { month: "2024-02", games: 1 },
      { month: "2024-03", games: 1 },
    ]);
  });

  it("reports an unknown player without storing anything", async () => {
    const { client } = fakeClient({}, { unknownPlayer: true });

    const result = await syncPlayer(
      { source: client, store, now: at("2024-03-15T10:00:00.000Z") },
      player,
    );

    expect(result).toEqual({ ok: false, error: "not-found" });
    expect((await store.syncedMonths({ site: "chesscom", username: user })).size).toBe(0);
  });

  it("stores months under the player's site", async () => {
    const lichess: Player = { site: "lichess", username: user };

    await syncPlayer(
      { source: fakeClient(games).client, store, now: at("2024-03-15T10:00:00.000Z") },
      lichess,
    );

    expect((await store.syncedMonths(lichess)).size).toBe(3);
    expect((await store.syncedMonths(player)).size).toBe(0);
  });

  it("fetches a month again while it still has unfinished games", async () => {
    await syncPlayer(
      {
        source: fakeClient(games, { ongoing: ["2024-01"] }).client,
        store,
        now: at("2024-03-15T10:00:00.000Z"),
      },
      player,
    );
    const { client, calls } = fakeClient(games);

    await syncPlayer(
      { source: client, store, now: at("2024-03-16T10:00:00.000Z") },
      player,
    );

    expect(calls).toEqual([`list:${user}`, "get:2024-01", "get:2024-03"]);
  });
});
