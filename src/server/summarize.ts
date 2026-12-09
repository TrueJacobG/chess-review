import { colorOf } from "../analysis/summary.ts";
import type { Game } from "../chesscom/game.ts";
import type { ReviewedGame } from "../db/reviewStore.ts";
import type { GameSummary } from "../shared/api.ts";

const DRAWS = new Set([
  "agreed",
  "repetition",
  "stalemate",
  "insufficient",
  "timevsinsufficient",
  "50move",
]);

const outcome = (result: string): GameSummary["result"] => {
  if (result === "win") return "win";
  return DRAWS.has(result) ? "draw" : "loss";
};

const accuracyOf = (
  game: Game,
  color: "w" | "b",
  reviewed: ReviewedGame | undefined,
): GameSummary["accuracy"] => {
  const source = reviewed?.accuracy ?? game.accuracies;
  if (!source) return { mine: null, theirs: null };
  const mine = color === "w" ? source.white : source.black;
  const theirs = color === "w" ? source.black : source.white;
  return { mine, theirs };
};

export const summarize = (
  game: Game,
  username: string,
  reviewed: ReviewedGame | undefined,
): GameSummary | null => {
  const color = colorOf(game, username);
  if (!color) return null;
  const mine = color === "w" ? game.white : game.black;
  const theirs = color === "w" ? game.black : game.white;
  return {
    uuid: game.uuid,
    url: game.url,
    playedAt: game.playedAt,
    timeClass: game.timeClass,
    timeControl: game.timeControl,
    rated: game.rated,
    color,
    result: outcome(mine.result),
    rating: mine.rating,
    opponent: theirs.username,
    opponentRating: theirs.rating,
    accuracy: accuracyOf(game, color, reviewed),
    analyzed: reviewed !== undefined,
  };
};
