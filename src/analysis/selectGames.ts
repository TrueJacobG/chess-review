import type { Game } from "../chesscom/game.ts";

export type SelectOptions = {
  uuid?: string | undefined;
  last: number;
  all: boolean;
  force: boolean;
  depth: number;
};

export type Reviewed = ReadonlyMap<string, { depth: number }>;

export const selectGames = (
  games: Game[],
  reviewed: Reviewed,
  options: SelectOptions,
): Game[] => {
  const newestFirst = [...games].sort((a, b) => b.playedAt.localeCompare(a.playedAt));
  const candidates = options.uuid
    ? newestFirst.filter((game) => game.uuid === options.uuid)
    : options.all
      ? newestFirst
      : newestFirst.slice(0, options.last);
  if (options.force) return candidates;
  return candidates.filter(
    (game) => (reviewed.get(game.uuid)?.depth ?? 0) < options.depth,
  );
};
