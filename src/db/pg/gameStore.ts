import { and, asc, eq, getTableColumns, or, type SQL, sql } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import type { Player } from "../../shared/player.ts";
import {
  fromRow,
  type GameStore,
  type PlayerRow,
  rankRecent,
  recentPlayersSql,
  toRow,
} from "../gameStore.ts";
import type { PgDb } from "./open.ts";
import { devicePlayers, games, syncedMonths } from "./schema.ts";

const CHUNK = 500;

const chunks = <T>(items: T[]): T[][] =>
  Array.from({ length: Math.ceil(items.length / CHUNK) }, (_, index) =>
    items.slice(index * CHUNK, (index + 1) * CHUNK),
  );

export const excludedColumns = (table: PgTable, skip: string[]): Record<string, SQL> =>
  Object.fromEntries(
    Object.entries(getTableColumns(table))
      .filter(([key]) => !skip.includes(key))
      .map(([key, column]) => [key, sql.raw(`excluded."${column.name}"`)]),
  );

const playedBy = ({ site, username }: Player) => {
  const key = username.toLowerCase();
  return and(
    eq(games.site, site),
    or(
      sql`lower(${games.whiteUsername}) = ${key}`,
      sql`lower(${games.blackUsername}) = ${key}`,
    ),
  );
};

export const createPgGameStore = (db: PgDb): GameStore => ({
  saveMonth: async ({ site, username: player }, month, monthGames, fetchedAt) => {
    const fetched = fetchedAt.toISOString();
    await db.transaction(async (tx) => {
      for (const rows of chunks(monthGames.map(toRow))) {
        await tx
          .insert(games)
          .values(rows)
          .onConflictDoUpdate({
            target: games.uuid,
            set: excludedColumns(games, ["uuid"]),
          });
      }
      await tx
        .insert(syncedMonths)
        .values({ site, player, month, fetchedAt: fetched })
        .onConflictDoUpdate({
          target: [syncedMonths.site, syncedMonths.player, syncedMonths.month],
          set: { fetchedAt: fetched },
        });
    });
  },

  listGames: async (player) => {
    const rows = await db
      .select()
      .from(games)
      .where(playedBy(player))
      .orderBy(asc(games.playedAt), asc(games.uuid));
    return rows.map(fromRow);
  },

  getGame: async (uuid) => {
    const [row] = await db.select().from(games).where(eq(games.uuid, uuid)).limit(1);
    return row ? fromRow(row) : null;
  },

  recentPlayers: async (deviceId, limit) =>
    rankRecent(await db.execute<PlayerRow>(recentPlayersSql(deviceId)), limit),

  touchPlayer: async (deviceId, { site, username: player }, at) => {
    const seenAt = at.toISOString();
    await db
      .insert(devicePlayers)
      .values({ deviceId, site, player, seenAt })
      .onConflictDoUpdate({
        target: [devicePlayers.deviceId, devicePlayers.site, devicePlayers.player],
        set: { seenAt: sql`greatest(${devicePlayers.seenAt}, excluded.seen_at)` },
      });
  },

  syncedMonths: async ({ site, username }) => {
    const rows = await db
      .select()
      .from(syncedMonths)
      .where(and(eq(syncedMonths.site, site), eq(syncedMonths.player, username)))
      .orderBy(asc(syncedMonths.month));
    return new Map(rows.map((row) => [row.month, new Date(row.fetchedAt)]));
  },
});
