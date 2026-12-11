import { asc } from "drizzle-orm";
import { type UsageEvent, usageEventSchema } from "../shared/api.ts";
import type { Db } from "./open.ts";
import { events } from "./schema.ts";

export type StoredEvent = UsageEvent & { deviceId: string; at: string };

export type EventStore = {
  record(event: StoredEvent): Promise<void>;
  list(): Promise<StoredEvent[]>;
};

type EventRow = typeof events.$inferSelect;

export const fromEventRow = ({ deviceId, name, page, at }: EventRow): StoredEvent => ({
  ...usageEventSchema.parse({ name, page }),
  deviceId,
  at,
});

export const createEventStore = (db: Db): EventStore => ({
  record: async (event) => {
    await db.insert(events).values(event);
  },
  list: async () =>
    (await db.select().from(events).orderBy(asc(events.id))).map(fromEventRow),
});
