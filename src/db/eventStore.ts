import { asc, lt } from "drizzle-orm";
import { type UsageEvent, usageEventSchema } from "../shared/api.ts";
import type { Db } from "./open.ts";
import { events } from "./schema.ts";

export type StoredEvent = UsageEvent & { deviceId: string; at: string };

export type EventStore = {
  record(event: StoredEvent): Promise<void>;
  list(): Promise<StoredEvent[]>;
  deleteBefore(at: string): Promise<void>;
};

const RETENTION_MS = 365 * 24 * 60 * 60 * 1000;

export const pruneEvents = (store: EventStore, now: Date) =>
  store.deleteBefore(new Date(now.getTime() - RETENTION_MS).toISOString());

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
  deleteBefore: async (at) => {
    await db.delete(events).where(lt(events.at, at));
  },
});
