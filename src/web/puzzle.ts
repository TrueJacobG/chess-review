import { startExplore } from "./explore.ts";

export type Verdict = "illegal" | "best" | "other";

export const judgeMove = (fen: string, uci: string, bestUci: string): Verdict => {
  const played = startExplore(fen, uci)?.moves[0];
  if (!played) return "illegal";
  return played.uci.slice(0, 4) === bestUci.slice(0, 4) ? "best" : "other";
};
