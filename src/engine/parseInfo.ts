import type { EngineLine } from "./types.ts";

const numberAfter = (tokens: string[], name: string): number | undefined => {
  const index = tokens.indexOf(name);
  if (index < 0) return undefined;
  const value = Number(tokens[index + 1]);
  return Number.isFinite(value) ? value : undefined;
};

export const parseInfoLine = (line: string): EngineLine | null => {
  const tokens = line.trim().split(/\s+/);
  if (tokens[0] !== "info") return null;

  const scoreIndex = tokens.indexOf("score");
  const pvIndex = tokens.indexOf("pv");
  const depth = numberAfter(tokens, "depth");
  if (scoreIndex < 0 || pvIndex < 0 || depth === undefined) return null;

  const kind = tokens[scoreIndex + 1];
  const value = Number(tokens[scoreIndex + 2]);
  if ((kind !== "cp" && kind !== "mate") || !Number.isFinite(value)) return null;
  const bound = tokens[scoreIndex + 3];
  if (bound === "lowerbound" || bound === "upperbound") return null;

  const pv = tokens.slice(pvIndex + 1);
  if (pv.length === 0) return null;
  return {
    depth,
    multipv: numberAfter(tokens, "multipv") ?? 1,
    score: { kind, value },
    pv,
  };
};
