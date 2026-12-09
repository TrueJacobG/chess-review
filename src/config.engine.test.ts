import { describe, expect, it } from "vitest";
import { loadConfig } from "./config.ts";

const flags = { username: "player" };

describe("loadConfig engine and server settings", () => {
  it("defaults to Stockfish on the PATH at depth 18 on a local port", () => {
    const result = loadConfig({ env: {}, flags, cpuCount: 12 });

    expect(result).toMatchObject({
      ok: true,
      value: {
        port: 4173,
        engine: { path: "stockfish", depth: 18, threads: 8, hashMb: 512 },
      },
    });
  });

  it.each([
    [1, 1],
    [2, 1],
    [4, 2],
    [32, 8],
  ])("with %i cpus it defaults to %i engine threads", (cpus, threads) => {
    const result = loadConfig({ env: {}, flags, cpuCount: cpus });

    expect(result.ok && result.value.engine.threads).toBe(threads);
  });

  it("reads engine settings from the environment", () => {
    const result = loadConfig({
      env: {
        CHESS_REVIEW_ENGINE: "/opt/stockfish",
        CHESS_REVIEW_DEPTH: "22",
        CHESS_REVIEW_THREADS: "3",
        CHESS_REVIEW_HASH_MB: "2048",
        CHESS_REVIEW_PORT: "8080",
      },
      flags,
      cpuCount: 12,
    });

    expect(result).toMatchObject({
      ok: true,
      value: {
        port: 8080,
        engine: { path: "/opt/stockfish", depth: 22, threads: 3, hashMb: 2048 },
      },
    });
  });

  it("lets flags override the environment", () => {
    const result = loadConfig({
      env: { CHESS_REVIEW_DEPTH: "22" },
      flags: {
        ...flags,
        depth: "12",
        engine: "sf",
        threads: "2",
        hash: "64",
        port: "9000",
      },
      cpuCount: 12,
    });

    expect(result).toMatchObject({
      ok: true,
      value: { port: 9000, engine: { path: "sf", depth: 12, threads: 2, hashMb: 64 } },
    });
  });

  it.each([
    ["depth", { depth: "0" }],
    ["depth", { depth: "41" }],
    ["depth", { depth: "abc" }],
    ["depth", { depth: "12.5" }],
    ["threads", { threads: "0" }],
    ["hash", { hash: "-1" }],
    ["port", { port: "70000" }],
  ])("rejects an invalid %s", (name, bad) => {
    const result = loadConfig({ env: {}, flags: { ...flags, ...bad }, cpuCount: 12 });

    expect(result.ok).toBe(false);
    expect(!result.ok && result.error.join(" ")).toContain(name);
  });
});
