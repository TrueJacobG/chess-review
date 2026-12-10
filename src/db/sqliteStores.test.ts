import { describe } from "vitest";
import { openStores } from "./openStores.ts";
import { describeStores } from "./storeContract.ts";

describe("SQLite stores", () => {
  describeStores(() => openStores({ dbPath: ":memory:", databaseUrl: null }));
});
