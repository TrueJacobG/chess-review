import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";
import { describe, expect, it } from "vitest";

const folder = fileURLToPath(new URL("../../drizzle", import.meta.url));
const migrations = readdirSync(folder)
  .filter((name) => name.endsWith(".sql"))
  .toSorted();

const apply = (db: Database.Database, name: string) => {
  const statements = readFileSync(`${folder}/${name}`, "utf8").split(
    "--> statement-breakpoint",
  );
  for (const statement of statements) db.exec(statement);
};

describe("SQLite migrations", () => {
  it("moves reviews made before devices existed to the local device", () => {
    const db = new Database(":memory:");
    for (const name of migrations.slice(0, 2)) apply(db, name);
    db.exec(`
      insert into games values ('g1', 'u', '2024-01-01T00:00:00.000Z', '600', 'rapid', 1,
        'Player', 1500, 'win', 'Opponent', 1500, 'lose', null, null, 'pgn', null);
      insert into synced_months values ('player', '2024-01', '2024-02-03T00:00:00.000Z');
      insert into game_reviews values ('g1', 'Fake', 12, '2024-02-04T00:00:00.000Z', 80, 70);
      insert into move_reviews values ('g1', 1, 'w', 'best', 0, 100, null, '{}');
    `);

    for (const name of migrations.slice(2)) apply(db, name);

    expect(db.prepare("select device_id, game_uuid from game_reviews").all()).toEqual([
      { device_id: "local", game_uuid: "g1" },
    ]);
    expect(db.prepare("select device_id, ply from move_reviews").all()).toEqual([
      { device_id: "local", ply: 1 },
    ]);
    expect(db.prepare("select * from device_players").all()).toEqual([
      {
        device_id: "local",
        site: "chesscom",
        player: "player",
        seen_at: "2024-02-03T00:00:00.000Z",
      },
    ]);
  });

  it("puts every game and player synced before sites existed on chess.com", () => {
    const db = new Database(":memory:");
    for (const name of migrations.slice(0, 3)) apply(db, name);
    db.exec(`
      insert into games values ('g1', 'u', '2024-01-01T00:00:00.000Z', '600', 'rapid', 1,
        'Player', 1500, 'win', 'Opponent', 1500, 'lose', null, null, 'pgn', null);
      insert into synced_months values ('player', '2024-01', '2024-02-03T00:00:00.000Z');
      insert into device_players values ('local', 'player', '2024-02-03T00:00:00.000Z');
    `);

    for (const name of migrations.slice(3)) apply(db, name);

    expect(db.prepare("select uuid, site from games").all()).toEqual([
      { uuid: "g1", site: "chesscom" },
    ]);
    expect(db.prepare("select site, player, month from synced_months").all()).toEqual([
      { site: "chesscom", player: "player", month: "2024-01" },
    ]);
    expect(db.prepare("select site, player from device_players").all()).toEqual([
      { site: "chesscom", player: "player" },
    ]);
  });
});
