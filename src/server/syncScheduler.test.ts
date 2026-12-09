import { describe, expect, it } from "vitest";
import { ok } from "../result.ts";
import { createSyncScheduler } from "./syncScheduler.ts";

const summary = { monthsFetched: 1, gamesStored: 3, gamesSkipped: 0 };

const setup = () => {
  let clock = 0;
  const calls: string[] = [];
  let active = 0;
  let maxActive = 0;
  const scheduler = createSyncScheduler({
    now: () => new Date(clock),
    minIntervalMs: 600_000,
    sync: async (username) => {
      calls.push(username);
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
  it("skips a player synced less than the interval ago unless forced", async () => {
    const { scheduler, calls, advance } = setup();
    await scheduler.run("player", false);
    advance(60_000);

    const skipped = await scheduler.run("player", false);
    await scheduler.run("player", true);

    expect(skipped).toEqual(ok({ monthsFetched: 0, gamesStored: 0, gamesSkipped: 0 }));
    expect(calls).toEqual(["player", "player"]);
  });

  it("syncs again once the interval has passed", async () => {
    const { scheduler, calls, advance } = setup();
    await scheduler.run("player", false);
    advance(600_000);

    await scheduler.run("player", false);

    expect(calls).toHaveLength(2);
  });

  it("joins a sync that is already running for the same player", async () => {
    const { scheduler, calls } = setup();

    const [first, second] = await Promise.all([
      scheduler.run("player", true),
      scheduler.run("player", true),
    ]);

    expect(first).toEqual(second);
    expect(calls).toEqual(["player"]);
  });

  it("never talks to chess.com for two players at once", async () => {
    const { scheduler, calls, maxActive } = setup();

    await Promise.all([scheduler.run("a", false), scheduler.run("b", false)]);

    expect(calls).toEqual(["a", "b"]);
    expect(maxActive()).toBe(1);
  });
});
