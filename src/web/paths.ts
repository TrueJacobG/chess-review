import type { Player } from "../shared/player.ts";

const player = ({ site, username }: Player) =>
  `/p/${site}/${encodeURIComponent(username)}`;

export const paths = {
  home: "/",
  paste: "/paste",
  player,
  stats: (who: Player) => `${player(who)}/stats`,
  puzzles: (who: Player) => `${player(who)}/puzzles`,
  openings: (who: Player) => `${player(who)}/openings`,
  game: (who: Player, uuid: string) => `${player(who)}/games/${encodeURIComponent(uuid)}`,
};
