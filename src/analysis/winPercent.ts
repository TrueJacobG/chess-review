import type { Score } from "../engine/types.ts";

export const winPercent = (score: Score): number => {
  if (score.kind === "mate") return score.value > 0 ? 100 : 0;
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * score.value)) - 1);
};
