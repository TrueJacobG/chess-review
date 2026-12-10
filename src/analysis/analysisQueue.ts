import type { Result } from "../result.ts";
import type { AnalysisStatus } from "../shared/api.ts";
import type { AnalyzeError } from "./analyzeGame.ts";

type Keyed = { uuid: string };

export type RunAnalysis<T extends Keyed> = (
  item: T,
  depth: number,
  onProgress: (done: number, total: number, whiteWin: number) => void,
) => Promise<Result<unknown, string>>;

export type AnalysisQueue<T extends Keyed> = {
  enqueue(item: T, depth: number, urgent: boolean): AnalysisStatus;
  status(uuid: string): AnalysisStatus | null;
  idle(): Promise<void>;
};

type Job<T> = { item: T; status: AnalysisStatus };

const ERROR_TYPES: Record<AnalyzeError, string> = {
  "invalid-pgn": "urn:chess-review:invalid-pgn",
  "not-found": "urn:chess-review:engine-missing",
  "engine-crashed": "urn:chess-review:engine-crashed",
};

export const analyzeErrorType = (error: AnalyzeError): string => ERROR_TYPES[error];

const queued = (depth: number): AnalysisStatus => ({
  state: "queued",
  depth,
  done: 0,
  total: 0,
  whiteWins: [],
  error: null,
});

export const createAnalysisQueue = <T extends Keyed>(
  run: RunAnalysis<T>,
): AnalysisQueue<T> => {
  const jobs = new Map<string, Job<T>>();
  let waiting: string[] = [];
  let worker: Promise<void> | null = null;

  const runJob = async (job: Job<T>) => {
    job.status = { ...job.status, state: "running" };
    const result = await run(job.item, job.status.depth, (done, total, whiteWin) => {
      job.status = {
        ...job.status,
        done,
        total,
        whiteWins: [...job.status.whiteWins, whiteWin],
      };
    });
    if (result.ok) jobs.delete(job.item.uuid);
    else job.status = { ...job.status, state: "failed", error: result.error };
  };

  const drain = async () => {
    for (let uuid = waiting[0]; uuid !== undefined; uuid = waiting[0]) {
      waiting = waiting.slice(1);
      const job = jobs.get(uuid);
      if (job) await runJob(job);
    }
    worker = null;
  };

  const add = (item: T, depth: number, urgent: boolean) => {
    jobs.set(item.uuid, { item, status: queued(depth) });
    waiting = urgent ? [item.uuid, ...waiting] : [...waiting, item.uuid];
  };

  const promote = (uuid: string) => {
    waiting = [uuid, ...waiting.filter((other) => other !== uuid)];
  };

  return {
    enqueue: (item, depth, urgent) => {
      const existing = jobs.get(item.uuid);
      if (existing?.status.state === "running") return existing.status;
      if (existing?.status.state === "queued") {
        existing.status = {
          ...existing.status,
          depth: Math.max(depth, existing.status.depth),
        };
        if (urgent) promote(item.uuid);
      } else {
        add(item, depth, urgent);
      }
      worker ??= drain();
      return jobs.get(item.uuid)?.status ?? queued(depth);
    },
    status: (uuid) => jobs.get(uuid)?.status ?? null,
    idle: async () => {
      await worker;
    },
  };
};
