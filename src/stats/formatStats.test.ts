import { describe, expect, it } from "vitest";
import type { Stats } from "../shared/api.ts";
import { formatStats } from "./formatStats.ts";

const stats: Stats = {
  totals: { games: 4, wins: 2, draws: 1, losses: 1, averageAccuracy: 80.5, analyzed: 2 },
  openings: [
    {
      color: "w",
      name: "Scotch Game",
      games: 3,
      wins: 2,
      draws: 0,
      losses: 1,
      averageAccuracy: null,
    },
  ],
  phases: [
    { phase: "opening", moves: 10, winPointsLost: 20, averageLoss: 2, blunders: 1 },
    { phase: "middlegame", moves: 0, winPointsLost: 0, averageLoss: null, blunders: 0 },
    { phase: "endgame", moves: 5, winPointsLost: 5, averageLoss: 1, blunders: 0 },
  ],
  timeTrouble: {
    thresholdSeconds: 30,
    low: { moves: 4, errors: 2 },
    normal: { moves: 0, errors: 0 },
  },
  ratingTrend: [
    { playedAt: "2024-01-01T00:00:00.000Z", timeClass: "rapid", rating: 1400 },
    { playedAt: "2024-02-01T00:00:00.000Z", timeClass: "rapid", rating: 1450 },
  ],
};

describe("formatStats", () => {
  const text = formatStats(stats);

  it("summarizes the totals", () => {
    expect(text).toContain("Games: 4 (2W 1D 1L), 2 analyzed, average accuracy 80.5");
  });

  it("lists openings and uses a dash for missing accuracy", () => {
    expect(text).toMatch(/White\s+Scotch Game\s+3 games\s+2W 0D 1L\s+accuracy -/);
  });

  it("reports the error rate under the clock limit", () => {
    expect(text).toContain("under limit: 2 of 4 moves (50%)");
    expect(text).toContain("otherwise:   0 of 0 moves (-)");
  });

  it("shows the rating movement per time class", () => {
    expect(text).toContain("rapid    1400 -> 1450 (2 games)");
  });
});
