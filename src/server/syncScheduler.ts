import type { ClientError } from "../chesscom/client.ts";
import { ok, type Result } from "../result.ts";
import type { SyncSummaryDto } from "../shared/api.ts";

type SyncResult = Result<SyncSummaryDto, ClientError>;

type SchedulerDeps = {
  sync: (username: string) => Promise<SyncResult>;
  now: () => Date;
  minIntervalMs: number;
};

export type SyncScheduler = {
  run(username: string, force: boolean): Promise<SyncResult>;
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

  const isFresh = (username: string) => {
    const last = lastSynced.get(username);
    return last !== undefined && now().getTime() - last < minIntervalMs;
  };

  const start = (username: string) => {
    const job = queue.then(async () => {
      const result = await sync(username);
      if (result.ok) lastSynced.set(username, now().getTime());
      return result;
    });
    queue = job.catch(() => undefined);
    running.set(username, job);
    void job.finally(() => running.delete(username));
    return job;
  };

  return {
    run: async (username, force) => {
      const inFlight = running.get(username);
      if (inFlight) return inFlight;
      if (!force && isFresh(username)) return ok(NOTHING_NEW);
      return start(username);
    },
  };
};
