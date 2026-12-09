import type { Classification } from "./types.ts";

type Input = { winDrop: number; isBest: boolean };

export const classifyMove = ({ winDrop, isBest }: Input): Classification => {
  if (isBest) return "best";
  if (winDrop >= 30) return "blunder";
  if (winDrop >= 20) return "mistake";
  if (winDrop >= 10) return "inaccuracy";
  return "good";
};
