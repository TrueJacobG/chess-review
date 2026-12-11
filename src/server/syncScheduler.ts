import type { ClientError } from "../chesscom/client.ts";
import { ok, type Result } from "../result.ts";
import type { SyncSummaryDto } from "../shared/api.ts";
import { type Player, playerKey } from "../shared/player.ts";

type SyncResult = Result<SyncSummaryDto, ClientError>;

type SchedulerDeps = {
  sync: (player: Player) => Promise<SyncResult>;
  now: () => Date;
  minIntervalMs: number;
};

export type SyncScheduler = {
  run(player: Player, force: boolean): Promise<SyncResult>;
};

const NOTHING_NEW: SyncSummaryDto = { monthsFetched: 0, gamesStored: 0, gamesSkipped: 0 };

export const createSyncScheduler = ({
  sync,
  now,
  minIntervalMs,
}: SchedulerDeps): SyncScheduler => {
  const lastSynced = new Map<string, number>();
  const running = new Map<string, Promise<SyncResult>>();
  let queue: Promise<unknown> = Promise.resolve();

  const isFresh = (key: string) => {
    const last = lastSynced.get(key);
    return last !== undefined && now().getTime() - last < minIntervalMs;
  };

  const start = (player: Player, key: string) => {
    const job = queue.then(async () => {
      const result = await sync(player);
      if (result.ok) lastSynced.set(key, now().getTime());
      return result;
    });
    queue = job.catch(() => undefined);
    running.set(key, job);
    void job.finally(() => running.delete(key));
    return job;
  };

  return {
    run: async (player, force) => {
      const key = playerKey(player);
      const inFlight = running.get(key);
      if (inFlight) return inFlight;
      if (!force && isFresh(key)) return ok(NOTHING_NEW);
      return start(player, key);
    },
  };
};
