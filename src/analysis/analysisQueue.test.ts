import { describe, expect, it } from "vitest";
import type { AnalyzeError } from "../analysis/analyzeGame.ts";
import type { Game } from "../chesscom/game.ts";
import { err, ok, type Result } from "../result.ts";
import { game } from "../testing/fixtures.ts";
import {
  analyzeErrorType,
  createAnalysisQueue,
  type RunAnalysis,
} from "./analysisQueue.ts";

type Call = { uuid: string; depth: number };

const gate = () => {
  let open: () => void = () => {};
  const opened = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { opened, open };
};

const recordingRun = (failures: Record<string, AnalyzeError> = {}) => {
  const calls: Call[] = [];
  const first = gate();
  const run: RunAnalysis<Game> = async (played, depth, onProgress) => {
    calls.push({ uuid: played.uuid, depth });
    if (calls.length === 1) await first.opened;
    onProgress(1, 2, 50);
    onProgress(2, 2, 60);
    const failure = failures[played.uuid];
    const result: Result<null, string> = failure
      ? err(analyzeErrorType(failure))
      : ok(null);
    return result;
  };
  return { run, calls, release: first.open };
};

const a = game({ uuid: "a" });
const b = game({ uuid: "b" });
const c = game({ uuid: "c" });

describe("analysis queue", () => {
  it("runs one game at a time in the order they were added", async () => {
    const { run, calls, release } = recordingRun();
    const queue = createAnalysisQueue(run);

    queue.enqueue(a, 12, false);
    queue.enqueue(b, 12, false);
    expect(queue.status("a")?.state).toBe("running");
    expect(queue.status("b")?.state).toBe("queued");
    release();
    await queue.idle();

    expect(calls.map((call) => call.uuid)).toEqual(["a", "b"]);
  });

  it("puts an urgent game in front of the waiting ones", async () => {
    const { run, calls, release } = recordingRun();
    const queue = createAnalysisQueue(run);

    queue.enqueue(a, 12, false);
    queue.enqueue(b, 12, false);
    queue.enqueue(c, 12, false);
    queue.enqueue(c, 12, true);
    release();
    await queue.idle();

    expect(calls.map((call) => call.uuid)).toEqual(["a", "c", "b"]);
  });

  it("does not run the same game twice and keeps the deeper depth", async () => {
    const { run, calls, release } = recordingRun();
    const queue = createAnalysisQueue(run);

    queue.enqueue(a, 12, false);
    queue.enqueue(b, 12, false);
    queue.enqueue(b, 18, false);
    queue.enqueue(a, 18, true);
    release();
    await queue.idle();

    expect(calls).toEqual([
      { uuid: "a", depth: 12 },
      { uuid: "b", depth: 18 },
    ]);
  });

  it("reports progress with the evaluations so far while running", async () => {
    const progress = gate();
    const queue = createAnalysisQueue(async (_played, _depth, onProgress) => {
      onProgress(1, 3, 52);
      await progress.opened;
      return ok(null);
    });

    queue.enqueue(a, 12, true);

    expect(queue.status("a")).toEqual({
      state: "running",
      depth: 12,
      done: 1,
      total: 3,
      whiteWins: [52],
      error: null,
    });
    progress.open();
    await queue.idle();
    expect(queue.status("a")).toBeNull();
  });

  it("keeps a failed game with the error until it is queued again", async () => {
    const { run, release } = recordingRun({ a: "not-found" });
    const queue = createAnalysisQueue(run);
    release();

    queue.enqueue(a, 12, true);
    await queue.idle();

    expect(queue.status("a")).toMatchObject({
      state: "failed",
      error: "urn:chess-review:engine-missing",
    });
    queue.enqueue(a, 12, true);
    expect(queue.status("a")?.state).toBe("running");
    await queue.idle();
  });
});
