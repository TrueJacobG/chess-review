import { asc } from "drizzle-orm";
import { type EventStore, fromEventRow } from "../eventStore.ts";
import type { PgDb } from "./open.ts";
import { events } from "./schema.ts";

export const createPgEventStore = (db: PgDb): EventStore => ({
  record: async (event) => {
    await db.insert(events).values(event);
  },
  list: async () =>
    (await db.select().from(events).orderBy(asc(events.id))).map(fromEventRow),
});
