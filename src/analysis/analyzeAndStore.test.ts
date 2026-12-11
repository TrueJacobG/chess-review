import { describe, expect, it } from "vitest";
import { createGameStore } from "../db/gameStore.ts";
import { openDb } from "../db/open.ts";
import { createReviewStore } from "../db/reviewStore.ts";
import type { Engine } from "../engine/types.ts";
import { err, ok } from "../result.ts";
import { game } from "../testing/fixtures.ts";
import { analyzeAndStore } from "./analyzeAndStore.ts";

const pgn = '[Event "x"]\n\n1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0';
const now = () => new Date("2026-12-09T20:00:00.000Z");

const setup = async (engine: Engine) => {
  const db = openDb(":memory:");
  const played = game({ pgn });
  await createGameStore(db).saveMonth(
    { site: "chesscom", username: "opponent" },
    "2024-01",
    [played],
    now(),
  );
  const reviews = createReviewStore(db);
  return {
    reviews,
    played,
    deps: { engine, reviews, deviceId: "device", now, depth: 18 },
  };
};

const steadyEngine: Engine = {
  name: "Fake 1",
  analyze: async () =>
    ok({
      lines: [{ multipv: 1, depth: 18, score: { kind: "cp", value: 0 }, pv: ["e2e4"] }],
    }),
  close: () => {},
};

describe("analyzeAndStore", () => {
  it("saves the review with the engine name and depth", async () => {
    const { reviews, played, deps } = await setup(steadyEngine);

    const result = await analyzeAndStore(deps, played);

    expect(result.ok).toBe(true);
    expect(await reviews.getReview("device", played.uuid)).toMatchObject({
      engine: "Fake 1",
      depth: 18,
      analyzedAt: now(),
    });
  });

  it("stores nothing when the engine fails", async () => {
    const failing: Engine = {
      ...steadyEngine,
      analyze: async () => err("engine-crashed"),
    };
    const { reviews, played, deps } = await setup(failing);

    const result = await analyzeAndStore(deps, played);

    expect(result).toEqual({ ok: false, error: "engine-crashed" });
    expect(await reviews.getReview("device", played.uuid)).toBeNull();
  });
});
