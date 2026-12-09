export type Phase = "opening" | "middlegame" | "endgame";

const OPENING_PLIES = 20;
const ENDGAME_PIECES = 6;

export const phaseOf = (fen: string, ply: number): Phase => {
  const board = fen.split(" ")[0] ?? "";
  const pieces = board.match(/[nbrq]/gi)?.length ?? 0;
  if (pieces <= ENDGAME_PIECES) return "endgame";
  return ply <= OPENING_PLIES ? "opening" : "middlegame";
};
