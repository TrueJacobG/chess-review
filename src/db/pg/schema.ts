import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
} from "drizzle-orm/pg-core";

export const games = pgTable(
  "games",
  {
    uuid: text("uuid").primaryKey(),
    site: text("site").notNull().default("chesscom"),
    url: text("url").notNull(),
    playedAt: text("played_at").notNull(),
    timeControl: text("time_control").notNull(),
    timeClass: text("time_class").notNull(),
    rated: boolean("rated").notNull(),
    whiteUsername: text("white_username").notNull(),
    whiteRating: integer("white_rating").notNull(),
    whiteResult: text("white_result").notNull(),
    blackUsername: text("black_username").notNull(),
    blackRating: integer("black_rating").notNull(),
    blackResult: text("black_result").notNull(),
    accuracyWhite: doublePrecision("accuracy_white"),
    accuracyBlack: doublePrecision("accuracy_black"),
    pgn: text("pgn").notNull(),
    finalFen: text("final_fen"),
  },
  (table) => [
    index("games_played_at_idx").on(table.playedAt),
    index("games_white_lower_idx").on(sql`lower(${table.whiteUsername})`),
    index("games_black_lower_idx").on(sql`lower(${table.blackUsername})`),
  ],
);

export const syncedMonths = pgTable(
  "synced_months",
  {
    site: text("site").notNull().default("chesscom"),
    player: text("player").notNull(),
    month: text("month").notNull(),
    fetchedAt: text("fetched_at").notNull(),
  },
  (table) => [primaryKey({ columns: [table.site, table.player, table.month] })],
);

export const devicePlayers = pgTable(
  "device_players",
  {
    deviceId: text("device_id").notNull(),
    site: text("site").notNull().default("chesscom"),
    player: text("player").notNull(),
    seenAt: text("seen_at").notNull(),
  },
  (table) => [primaryKey({ columns: [table.deviceId, table.site, table.player] })],
);

export const gameReviews = pgTable(
  "game_reviews",
  {
    deviceId: text("device_id").notNull(),
    gameUuid: text("game_uuid")
      .notNull()
      .references(() => games.uuid, { onDelete: "cascade" }),
    engine: text("engine").notNull(),
    depth: integer("depth").notNull(),
    analyzedAt: text("analyzed_at").notNull(),
    accuracyWhite: doublePrecision("accuracy_white"),
    accuracyBlack: doublePrecision("accuracy_black"),
  },
  (table) => [primaryKey({ columns: [table.deviceId, table.gameUuid] })],
);

export const moveReviews = pgTable(
  "move_reviews",
  {
    deviceId: text("device_id").notNull(),
    gameUuid: text("game_uuid")
      .notNull()
      .references(() => games.uuid, { onDelete: "cascade" }),
    ply: integer("ply").notNull(),
    color: text("color").notNull(),
    classification: text("classification").notNull(),
    winDrop: doublePrecision("win_drop").notNull(),
    accuracy: doublePrecision("accuracy").notNull(),
    clockSeconds: doublePrecision("clock_seconds"),
    detail: jsonb("detail").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.deviceId, table.gameUuid, table.ply] }),
    index("move_reviews_classification_idx").on(table.classification),
    check("move_reviews_color_check", sql`${table.color} in ('w', 'b')`),
    check(
      "move_reviews_classification_check",
      sql`${table.classification} in ('best', 'good', 'inaccuracy', 'mistake', 'blunder')`,
    ),
  ],
);

export const events = pgTable(
  "events",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    deviceId: text("device_id").notNull(),
    name: text("name").notNull(),
    page: text("page").notNull(),
    at: text("at").notNull(),
  },
  (table) => [index("events_at_idx").on(table.at)],
);
