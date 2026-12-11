import { createEventStore, type EventStore } from "./eventStore.ts";
import { createGameStore, type GameStore } from "./gameStore.ts";
import { openDb } from "./open.ts";
import { createPgEventStore } from "./pg/eventStore.ts";
import { createPgGameStore } from "./pg/gameStore.ts";
import { openPgDb } from "./pg/open.ts";
import { createPgReviewStore } from "./pg/reviewStore.ts";
import { createReviewStore, type ReviewStore } from "./reviewStore.ts";

export type Stores = {
  games: GameStore;
  reviews: ReviewStore;
  events: EventStore;
  close(): Promise<void>;
};

type Target = { dbPath: string; databaseUrl: string | null };

export const openStores = async ({ dbPath, databaseUrl }: Target): Promise<Stores> => {
  if (databaseUrl) {
    const db = await openPgDb(databaseUrl);
    return {
      games: createPgGameStore(db),
      reviews: createPgReviewStore(db),
      events: createPgEventStore(db),
      close: () => db.$client.end(),
    };
  }
  const db = openDb(dbPath);
  return {
    games: createGameStore(db),
    reviews: createReviewStore(db),
    events: createEventStore(db),
    close: async () => {
      db.$client.close();
    },
  };
};
