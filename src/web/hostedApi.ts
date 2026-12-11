import { Chess } from "chess.js";
import { analyzeErrorType, createAnalysisQueue } from "../analysis/analysisQueue.ts";
import {
  analyzePosition,
  fromEngine,
  terminalAnalysis,
} from "../analysis/analyzePosition.ts";
import type { EngineProvider } from "../engine/engineProvider.ts";
import { err, ok, type Result } from "../result.ts";
import type {
  EngineLineDto,
  GameDetail,
  GamesPage,
  LineMove,
  PositionEvalDto,
  ReviewUpload,
} from "../shared/api.ts";

export type HttpApi = {
  fetchGame(username: string, uuid: string): Promise<GameDetail>;
  fetchUnanalyzed(username: string, limit: number): Promise<GamesPage>;
  uploadReview(username: string, uuid: string, upload: ReviewUpload): Promise<GameDetail>;
};

type Job = { uuid: string; username: string; fens: string[] };

export const EXPLORE_DEPTH = 14;
const PV_MAX = 64;

export const fensOf = (line: LineMove[]): string[] => {
  const first = line[0];
  return first ? [first.fenBefore, ...line.map((move) => move.fenAfter)] : [];
};

const failure = (error: unknown) =>
  error instanceof Error ? error.message : "urn:chess-review:upload-failed";

export const createHostedApi = ({
  engine,
  http,
}: {
  engine: EngineProvider;
  http: HttpApi;
}) => {
  const evaluateAll = async (
    fens: string[],
    depth: number,
    onProgress: (done: number, total: number, whiteWin: number) => void,
  ): Promise<Result<{ name: string; positions: (EngineLineDto | null)[] }, string>> => {
    const started = await engine.get();
    if (!started.ok) return err(analyzeErrorType(started.error));
    const positions: (EngineLineDto | null)[] = [];
    for (const [index, fen] of fens.entries()) {
      const board = new Chess(fen);
      const terminal = terminalAnalysis(board);
      if (terminal) {
        positions.push(null);
        onProgress(index + 1, fens.length, terminal.whiteWin);
        continue;
      }
      const evaluation = await started.value.analyze(fen, depth);
      if (!evaluation.ok) {
        engine.reset();
        return err(analyzeErrorType(evaluation.error));
      }
      const best = evaluation.value.lines[0];
      positions.push(best ? { score: best.score, pv: best.pv.slice(0, PV_MAX) } : null);
      onProgress(index + 1, fens.length, fromEngine(board, evaluation.value).whiteWin);
    }
    return ok({ name: started.value.name, positions });
  };

  const queue = createAnalysisQueue<Job>(async (job, depth, onProgress) => {
    const evaluated = await evaluateAll(job.fens, depth, onProgress);
    if (!evaluated.ok) return evaluated;
    const { name, positions } = evaluated.value;
    try {
      await http.uploadReview(job.username, job.uuid, { engine: name, depth, positions });
      return ok(null);
    } catch (error) {
      return err(failure(error));
    }
  });

  const withJob = (detail: GameDetail): GameDetail => {
    const status = queue.status(detail.game.uuid);
    return {
      ...detail,
      analysis: status,
      game: { ...detail.game, analysis: status?.state ?? null },
    };
  };

  const enqueue = (
    username: string,
    detail: GameDetail,
    depth: number,
    urgent: boolean,
  ) => {
    if ((detail.review?.depth ?? 0) >= depth) return;
    queue.enqueue(
      { uuid: detail.game.uuid, username, fens: fensOf(detail.line) },
      depth,
      urgent,
    );
  };

  return {
    fetchGame: async (username: string, uuid: string) =>
      withJob(await http.fetchGame(username, uuid)),

    withJobs: (page: GamesPage): GamesPage => ({
      ...page,
      games: page.games.map((game) => ({
        ...game,
        analysis: queue.status(game.uuid)?.state ?? game.analysis,
      })),
    }),

    analyzeGame: async (username: string, uuid: string, deep: boolean) => {
      const detail = await http.fetchGame(username, uuid);
      enqueue(username, detail, deep ? detail.depths.deep : detail.depths.quick, true);
      return withJob(detail);
    },

    analyzeLatest: async (username: string, last: number) => {
      const page = await http.fetchUnanalyzed(username, last);
      const pending = page.games.filter((game) => queue.status(game.uuid) === null);
      for (const game of pending) {
        const detail = await http.fetchGame(username, game.uuid);
        enqueue(username, detail, detail.depths.quick, false);
      }
      return { queued: pending.length };
    },

    evaluatePosition: async (fen: string): Promise<PositionEvalDto> => {
      const started = await engine.get();
      if (!started.ok) throw new Error(analyzeErrorType(started.error));
      const result = await analyzePosition(started.value, fen, EXPLORE_DEPTH);
      if (!result.ok) {
        if (result.error !== "invalid-fen") engine.reset();
        throw new Error(
          result.error === "invalid-fen"
            ? "urn:chess-review:invalid-fen"
            : analyzeErrorType(result.error),
        );
      }
      return { ...result.value, depth: EXPLORE_DEPTH };
    },

    idle: () => queue.idle(),
  };
};

export type HostedApi = ReturnType<typeof createHostedApi>;
