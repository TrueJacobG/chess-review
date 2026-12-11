const player = (username: string) => `/p/${encodeURIComponent(username)}`;

export const paths = {
  home: "/",
  paste: "/paste",
  player,
  stats: (username: string) => `${player(username)}/stats`,
  game: (username: string, uuid: string) =>
    `${player(username)}/games/${encodeURIComponent(uuid)}`,
};
