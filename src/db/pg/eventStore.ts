import { asc, lt } from "drizzle-orm";
import { type EventStore, fromEventRow } from "../eventStore.ts";
import type { PgDb } from "./open.ts";
import { events } from "./schema.ts";

export const createPgEventStore = (db: PgDb): EventStore => ({
  record: async (event) => {
    await db.insert(events).values(event);
  },
  list: async () =>
    (await db.select().from(events).orderBy(asc(events.id))).map(fromEventRow),
  deleteBefore: async (at) => {
    await db.delete(events).where(lt(events.at, at));
  },
});
