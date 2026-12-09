import type { Game } from "../chesscom/game.ts";
import type { ReviewedGame } from "../db/reviewStore.ts";
import type { GameSummary, GamesQuery } from "../shared/api.ts";
import { summarize } from "./summarize.ts";

type Page = { games: GameSummary[]; total: number; nextOffset: number | null };

const withRatingChange = (oldestFirst: GameSummary[]): GameSummary[] => {
  const previous = new Map<string, number>();
  return oldestFirst.map((summary) => {
    const before = previous.get(summary.timeClass);
    previous.set(summary.timeClass, summary.rating);
    return {
      ...summary,
      ratingChange: before === undefined ? null : summary.rating - before,
    };
  });
};

export const buildHistory = (
  games: Game[],
  username: string,
  reviewed: Map<string, ReviewedGame>,
): GameSummary[] =>
  withRatingChange(
    games
      .map((game) => summarize(game, username, reviewed.get(game.uuid)))
      .filter((summary): summary is GameSummary => summary !== null)
      .toSorted((a, b) => a.playedAt.localeCompare(b.playedAt)),
  ).toReversed();

const matches = (summary: GameSummary, query: GamesQuery) => {
  const opponent = query.opponent?.toLowerCase();
  return (
    (query.timeClass === undefined || summary.timeClass === query.timeClass) &&
    (query.result === undefined || summary.result === query.result) &&
    (query.color === undefined || summary.color === query.color) &&
    (query.analyzed === undefined || summary.analyzed === (query.analyzed === "yes")) &&
    (!opponent || summary.opponent.toLowerCase().includes(opponent))
  );
};

export const pageOf = (history: GameSummary[], query: GamesQuery): Page => {
  const filtered = history.filter((summary) => matches(summary, query));
  const end = query.offset + query.limit;
  return {
    games: filtered.slice(query.offset, end),
    total: filtered.length,
    nextOffset: end < filtered.length ? end : null,
  };
};
