import type { GameSource } from "../sync/source.ts";
import type { ChessComClient } from "./client.ts";

const ARCHIVE_MONTH = /\/games\/(\d{4})\/(\d{2})$/;
const API = "https://api.chess.com/pub/player/";

const monthOf = (url: string) => {
  const match = ARCHIVE_MONTH.exec(url);
  return match ? `${match[1]}-${match[2]}` : null;
};

export const chessComSource = (client: ChessComClient): GameSource => ({
  listMonths: async (username) => {
    const archives = await client.listArchives(username);
    if (!archives.ok) return archives;
    return {
      ok: true,
      value: archives.value.map(monthOf).filter((month) => month !== null),
    };
  },
  getMonth: (username, month) =>
    client.getArchive(
      `${API}${encodeURIComponent(username.toLowerCase())}/games/${month.replace("-", "/")}`,
    ),
});
