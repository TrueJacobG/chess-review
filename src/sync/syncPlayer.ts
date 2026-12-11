import type { ChessComClient, ClientError } from "../chesscom/client.ts";
import type { GameStore } from "../db/gameStore.ts";
import { err, ok, type Result } from "../result.ts";
import type { Player } from "../shared/player.ts";

const LATE_GAME_GRACE_MS = 2 * 24 * 60 * 60 * 1000;
const ARCHIVE_MONTH = /\/games\/(\d{4})\/(\d{2})$/;

export type SyncProgress = { month: string; games: number };

export type SyncDeps = {
  client: ChessComClient;
  store: GameStore;
  now: () => Date;
  onProgress?: (progress: SyncProgress) => void;
};

export type SyncSummary = {
  monthsFetched: number;
  gamesStored: number;
  gamesSkipped: number;
};

type ArchiveMonth = { url: string; month: string; nextMonthStart: number };

const toArchiveMonth = (url: string): ArchiveMonth | null => {
  const match = ARCHIVE_MONTH.exec(url);
  if (!match) return null;
  const [, year, month] = match;
  return {
    url,
    month: `${year}-${month}`,
    nextMonthStart: Date.UTC(Number(year), Number(month), 1),
  };
};

const isComplete = (month: ArchiveMonth, fetchedAt: Date | undefined) =>
  fetchedAt !== undefined &&
  fetchedAt.getTime() >= month.nextMonthStart + LATE_GAME_GRACE_MS;

export const syncPlayer = async (
  { client, store, now, onProgress }: SyncDeps,
  username: string,
): Promise<Result<SyncSummary, ClientError>> => {
  const player: Player = { site: "chesscom", username: username.toLowerCase() };
  const archives = await client.listArchives(player.username);
  if (!archives.ok) return err(archives.error);

  const synced = await store.syncedMonths(player);
  const pending = archives.value
    .map(toArchiveMonth)
    .filter((month) => month !== null)
    .filter((month) => !isComplete(month, synced.get(month.month)))
    .sort((a, b) => a.month.localeCompare(b.month));

  const summary: SyncSummary = { monthsFetched: 0, gamesStored: 0, gamesSkipped: 0 };
  for (const month of pending) {
    const archive = await client.getArchive(month.url);
    if (!archive.ok) return err(archive.error);
    await store.saveMonth(player, month.month, archive.value.games, now());
    summary.monthsFetched += 1;
    summary.gamesStored += archive.value.games.length;
    summary.gamesSkipped += archive.value.skipped;
    onProgress?.({ month: month.month, games: archive.value.games.length });
  }
  return ok(summary);
};
