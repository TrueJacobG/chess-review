import type { Result } from "../result.ts";

export type Score = { kind: "cp" | "mate"; value: number };

export type EngineLine = {
  multipv: number;
  depth: number;
  score: Score;
  pv: string[];
};

export type PositionEval = { lines: EngineLine[] };

export type EngineError = "not-found" | "engine-crashed";

export type Engine = {
  name: string;
  analyze(fen: string, depth?: number): Promise<Result<PositionEval, EngineError>>;
  close(): void;
};

export type ExitReason = "not-found" | "exited";

export type Transport = {
  send(line: string): void;
  onLine(handler: (line: string) => void): void;
  onExit(handler: (reason: ExitReason) => void): void;
  close(): void;
};
