import { describe, expect, it } from "vitest";
import { ok } from "../result.ts";
import type { Player } from "../shared/player.ts";
import { createSyncScheduler } from "./syncScheduler.ts";

const cc = (username: string): Player => ({ site: "chesscom", username });

const summary = { monthsFetched: 1, gamesStored: 3, gamesSkipped: 0 };

const setup = () => {
  let clock = 0;
  const calls: string[] = [];
  let active = 0;
  let maxActive = 0;
  const scheduler = createSyncScheduler({
    now: () => new Date(clock),
    minIntervalMs: 600_000,
    sync: async ({ site, username }) => {
      calls.push(`${site}:${username}`);
      active += 1;
      maxActive = Math.max(maxActive, active);
      await new Promise((resolve) => setImmediate(resolve));
      active -= 1;
      return ok(summary);
    },
  });
  return {
    scheduler,
    calls,
    maxActive: () => maxActive,
    advance: (ms: number) => {
      clock += ms;
    },
  };
};

describe("sync scheduler", () => {
  it("treats the same username on two sites as two players", async () => {
    const { scheduler, calls } = setup();
    await scheduler.run(cc("player"), false);

    await scheduler.run({ site: "lichess", username: "player" }, false);

    expect(calls).toEqual(["chesscom:player", "lichess:player"]);
  });

  it("skips a player synced less than the interval ago unless forced", async () => {
    const { scheduler, calls, advance } = setup();
    await scheduler.run(cc("player"), false);
    advance(60_000);

    const skipped = await scheduler.run(cc("player"), false);
    await scheduler.run(cc("player"), true);

    expect(skipped).toEqual(ok({ monthsFetched: 0, gamesStored: 0, gamesSkipped: 0 }));
    expect(calls).toEqual(["chesscom:player", "chesscom:player"]);
  });

  it("syncs again once the interval has passed", async () => {
    const { scheduler, calls, advance } = setup();
    await scheduler.run(cc("player"), false);
    advance(600_000);

    await scheduler.run(cc("player"), false);

    expect(calls).toHaveLength(2);
  });

  it("joins a sync that is already running for the same player", async () => {
    const { scheduler, calls } = setup();

    const [first, second] = await Promise.all([
      scheduler.run(cc("player"), true),
      scheduler.run(cc("player"), true),
    ]);

    expect(first).toEqual(second);
    expect(calls).toEqual(["chesscom:player"]);
  });

  it("never talks to chess.com for two players at once", async () => {
    const { scheduler, calls, maxActive } = setup();

    await Promise.all([scheduler.run(cc("a"), false), scheduler.run(cc("b"), false)]);

    expect(calls).toEqual(["chesscom:a", "chesscom:b"]);
    expect(maxActive()).toBe(1);
  });
});
