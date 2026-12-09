import {
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";

export const games = sqliteTable(
  "games",
  {
    uuid: text("uuid").primaryKey(),
    url: text("url").notNull(),
    playedAt: text("played_at").notNull(),
    timeControl: text("time_control").notNull(),
    timeClass: text("time_class").notNull(),
    rated: integer("rated", { mode: "boolean" }).notNull(),
    whiteUsername: text("white_username").notNull(),
    whiteRating: integer("white_rating").notNull(),
    whiteResult: text("white_result").notNull(),
    blackUsername: text("black_username").notNull(),
    blackRating: integer("black_rating").notNull(),
    blackResult: text("black_result").notNull(),
    accuracyWhite: real("accuracy_white"),
    accuracyBlack: real("accuracy_black"),
    pgn: text("pgn").notNull(),
    finalFen: text("final_fen"),
  },
  (table) => [index("games_played_at_idx").on(table.playedAt)],
);

export const syncedMonths = sqliteTable(
  "synced_months",
  {
    player: text("player").notNull(),
    month: text("month").notNull(),
    fetchedAt: text("fetched_at").notNull(),
  },
  (table) => [primaryKey({ columns: [table.player, table.month] })],
);
