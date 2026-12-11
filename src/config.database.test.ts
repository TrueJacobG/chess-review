import { describe, expect, it } from "vitest";
import { loadConfig } from "./config.ts";

describe("loadConfig database url", () => {
  it("uses SQLite when no database url is set", () => {
    const result = loadConfig({ env: {}, flags: {} });

    expect(result.ok && result.value.databaseUrl).toBeNull();
  });

  it.each([
    "postgres://chess:secret@db:5432/chess",
    "postgresql://chess@localhost/chess",
  ])("reads a Postgres url from the environment: %s", (url) => {
    const result = loadConfig({ env: { CHESS_REVIEW_DATABASE_URL: url }, flags: {} });

    expect(result.ok && result.value.databaseUrl).toBe(url);
  });

  it("rejects a url that is not Postgres without echoing it", () => {
    const result = loadConfig({
      env: { CHESS_REVIEW_DATABASE_URL: "mysql://user:secret@db/chess" },
      flags: {},
    });

    expect(result).toEqual({
      ok: false,
      error: ["database url must start with postgres:// or postgresql://"],
    });
  });
});
