import { err, ok, type Result } from "../result.ts";
import { parseInfoLine } from "./parseInfo.ts";
import type {
  Engine,
  EngineError,
  EngineLine,
  ExitReason,
  PositionEval,
  Transport,
} from "./types.ts";

export type EngineOptions = {
  threads: number;
  hashMb: number;
  multiPv: number;
  depth: number;
};

const toEngineError = (reason: ExitReason): EngineError =>
  reason === "not-found" ? "not-found" : "engine-crashed";

const deepestLines = (lines: string[]): EngineLine[] => {
  const byIndex = new Map<number, EngineLine>();
  for (const line of lines) {
    const parsed = parseInfoLine(line);
    if (!parsed) continue;
    const known = byIndex.get(parsed.multipv);
    if (!known || parsed.depth >= known.depth) byIndex.set(parsed.multipv, parsed);
  }
  return [...byIndex.values()].sort((a, b) => a.multipv - b.multipv);
};

export const createEngine = async (
  transport: Transport,
  options: EngineOptions,
): Promise<Result<Engine, EngineError>> => {
  let listener: ((line: string) => void) | null = null;
  let failure: ((reason: ExitReason) => void) | null = null;
  let exitReason: ExitReason | null = null;

  transport.onLine((line) => listener?.(line));
  transport.onExit((reason) => {
    exitReason = reason;
    failure?.(reason);
  });

  const collect = (isDone: (line: string) => boolean) =>
    new Promise<Result<string[], ExitReason>>((resolve) => {
      if (exitReason) return resolve(err(exitReason));
      const lines: string[] = [];
      const finish = (result: Result<string[], ExitReason>) => {
        listener = null;
        failure = null;
        resolve(result);
      };
      listener = (line) => {
        lines.push(line);
        if (isDone(line)) finish(ok(lines));
      };
      failure = (reason) => finish(err(reason));
    });

  const handshake = collect((line) => line === "uciok");
  transport.send("uci");
  const hello = await handshake;
  if (!hello.ok) return err(toEngineError(hello.error));
  const name =
    hello.value
      .find((line) => line.startsWith("id name "))
      ?.slice("id name ".length)
      .trim() ?? "unknown engine";

  transport.send(`setoption name Threads value ${options.threads}`);
  transport.send(`setoption name Hash value ${options.hashMb}`);
  transport.send(`setoption name MultiPV value ${options.multiPv}`);
  const ready = collect((line) => line === "readyok");
  transport.send("isready");
  const readied = await ready;
  if (!readied.ok) return err(toEngineError(readied.error));

  const search = async (
    fen: string,
    depth: number,
  ): Promise<Result<PositionEval, EngineError>> => {
    const pending = collect((line) => line.startsWith("bestmove"));
    transport.send(`position fen ${fen}`);
    transport.send(`go depth ${depth}`);
    const output = await pending;
    if (!output.ok) return err(toEngineError(output.error));
    return ok({ lines: deepestLines(output.value) });
  };

  let queue: Promise<unknown> = Promise.resolve();
  return ok({
    name,
    analyze: (fen, depth = options.depth) => {
      const run = queue.then(() => search(fen, depth));
      queue = run;
      return run;
    },
    close: () => transport.close(),
  });
};
