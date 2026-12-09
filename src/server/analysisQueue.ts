import type { AnalyzeError } from "../analysis/analyzeGame.ts";
import type { Game } from "../chesscom/game.ts";
import type { Result } from "../result.ts";
import type { AnalysisStatus } from "../shared/api.ts";

export type RunAnalysis = (
  game: Game,
  depth: number,
  onProgress: (done: number, total: number, whiteWin: number) => void,
) => Promise<Result<unknown, AnalyzeError>>;

export type AnalysisQueue = {
  enqueue(game: Game, depth: number, urgent: boolean): AnalysisStatus;
  status(uuid: string): AnalysisStatus | null;
  idle(): Promise<void>;
};

type Job = { game: Game; status: AnalysisStatus };

const ERROR_TYPES: Record<AnalyzeError, string> = {
  "invalid-pgn": "urn:chess-review:invalid-pgn",
  "not-found": "urn:chess-review:engine-missing",
  "engine-crashed": "urn:chess-review:engine-crashed",
};

const queued = (depth: number): AnalysisStatus => ({
  state: "queued",
  depth,
  done: 0,
  total: 0,
  whiteWins: [],
  error: null,
});

export const createAnalysisQueue = (run: RunAnalysis): AnalysisQueue => {
  const jobs = new Map<string, Job>();
  let waiting: string[] = [];
  let worker: Promise<void> | null = null;

  const runJob = async (job: Job) => {
    job.status = { ...job.status, state: "running" };
    const result = await run(job.game, job.status.depth, (done, total, whiteWin) => {
      job.status = {
        ...job.status,
        done,
        total,
        whiteWins: [...job.status.whiteWins, whiteWin],
      };
    });
    if (result.ok) jobs.delete(job.game.uuid);
    else
      job.status = { ...job.status, state: "failed", error: ERROR_TYPES[result.error] };
  };

  const drain = async () => {
    for (let uuid = waiting[0]; uuid !== undefined; uuid = waiting[0]) {
      waiting = waiting.slice(1);
      const job = jobs.get(uuid);
      if (job) await runJob(job);
    }
    worker = null;
  };

  const add = (game: Game, depth: number, urgent: boolean) => {
    jobs.set(game.uuid, { game, status: queued(depth) });
    waiting = urgent ? [game.uuid, ...waiting] : [...waiting, game.uuid];
  };

  const promote = (uuid: string) => {
    waiting = [uuid, ...waiting.filter((other) => other !== uuid)];
  };

  return {
    enqueue: (game, depth, urgent) => {
      const existing = jobs.get(game.uuid);
      if (existing?.status.state === "running") return existing.status;
      if (existing?.status.state === "queued") {
        existing.status = {
          ...existing.status,
          depth: Math.max(depth, existing.status.depth),
        };
        if (urgent) promote(game.uuid);
      } else {
        add(game, depth, urgent);
      }
      worker ??= drain();
      return jobs.get(game.uuid)?.status ?? queued(depth);
    },
    status: (uuid) => jobs.get(uuid)?.status ?? null,
    idle: async () => {
      await worker;
    },
  };
};
