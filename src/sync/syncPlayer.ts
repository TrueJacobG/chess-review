import type { ClientError } from "../chesscom/client.ts";
import type { GameStore } from "../db/gameStore.ts";
import { err, ok, type Result } from "../result.ts";
import type { Player } from "../shared/player.ts";
import type { GameSource } from "./source.ts";

const LATE_GAME_GRACE_MS = 2 * 24 * 60 * 60 * 1000;

export type SyncProgress = { month: string; games: number };

export type SyncDeps = {
  source: GameSource;
  store: GameStore;
  now: () => Date;
  onProgress?: (progress: SyncProgress) => void;
};

export type SyncSummary = {
  monthsFetched: number;
  gamesStored: number;
  gamesSkipped: number;
};

const nextMonthStart = (month: string) => {
  const [year, monthNumber] = month.split("-").map(Number);
  return Date.UTC(year ?? 0, monthNumber ?? 0, 1);
};

const isComplete = (month: string, fetchedAt: Date | undefined) =>
  fetchedAt !== undefined &&
  fetchedAt.getTime() >= nextMonthStart(month) + LATE_GAME_GRACE_MS;

export const syncPlayer = async (
  { source, store, now, onProgress }: SyncDeps,
  player: Player,
): Promise<Result<SyncSummary, ClientError>> => {
  const months = await source.listMonths(player.username);
  if (!months.ok) return err(months.error);

  const synced = await store.syncedMonths(player);
  const pending = months.value
    .filter((month) => !isComplete(month, synced.get(month)))
    .toSorted();

  const summary: SyncSummary = { monthsFetched: 0, gamesStored: 0, gamesSkipped: 0 };
  for (const month of pending) {
    const archive = await source.getMonth(player.username, month);
    if (!archive.ok) return err(archive.error);
    await store.saveMonth(player, month, archive.value.games, now());
    summary.monthsFetched += 1;
    summary.gamesStored += archive.value.games.length;
    summary.gamesSkipped += archive.value.skipped;
    onProgress?.({ month, games: archive.value.games.length });
  }
  return ok(summary);
};
