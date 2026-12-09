export type Outcome = "win" | "loss" | "draw";

const DRAWS = new Set([
  "agreed",
  "repetition",
  "stalemate",
  "insufficient",
  "timevsinsufficient",
  "50move",
]);

export const outcome = (result: string): Outcome => {
  if (result === "win") return "win";
  return DRAWS.has(result) ? "draw" : "loss";
};
