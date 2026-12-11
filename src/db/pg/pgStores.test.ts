import postgres from "postgres";
import { describe } from "vitest";
import { openStores } from "../openStores.ts";
import { describeStores } from "../storeContract.ts";

const url = process.env.CHESS_REVIEW_TEST_DATABASE_URL;

const emptyTables = async (databaseUrl: string) => {
  const client = postgres(databaseUrl, { max: 1, onnotice: () => {} });
  await client`truncate games, synced_months, device_players, game_reviews, move_reviews, events`;
  await client.end();
};

describe.skipIf(!url)("Postgres stores", () => {
  describeStores(async () => {
    const databaseUrl = url ?? "";
    const stores = await openStores({ dbPath: "", databaseUrl });
    await emptyTables(databaseUrl);
    return stores;
  });
});
