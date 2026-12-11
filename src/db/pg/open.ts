import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import * as schema from "./schema.ts";

const migrationsFolder = fileURLToPath(new URL("../../../drizzle-pg", import.meta.url));

export const openPgDb = async (url: string) => {
  const client = postgres(url, { max: 10, onnotice: () => {} });
  const db = drizzle({ client, schema });
  await migrate(db, { migrationsFolder });
  return db;
};

export type PgDb = Awaited<ReturnType<typeof openPgDb>>;
