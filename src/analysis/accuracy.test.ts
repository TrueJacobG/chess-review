import { describe, expect, it } from "vitest";
import { gameAccuracy, moveAccuracy } from "./accuracy.ts";

describe("moveAccuracy", () => {
  it("is 100 when no win probability was lost", () => {
    expect(moveAccuracy(0)).toBe(100);
  });

  it("is 100 when the move beat the engine's earlier estimate", () => {
    expect(moveAccuracy(-8)).toBe(100);
  });

  it("falls when the drop grows and stays within 0 to 100", () => {
    const values = [0, 5, 10, 20, 40, 100].map(moveAccuracy);

    expect(values).toEqual([...values].sort((a, b) => b - a));
    expect(values.every((value) => value >= 0 && value <= 100)).toBe(true);
  });

  it("gives about 65 for a ten point drop", () => {
    expect(moveAccuracy(10)).toBeCloseTo(64.6, 0);
  });
});

describe("gameAccuracy", () => {
  it("has nothing to report without moves", () => {
    expect(gameAccuracy([])).toBeNull();
  });

  it("is 100 for a flawless game", () => {
    expect(gameAccuracy([100, 100, 100])).toBeCloseTo(100, 6);
  });

  it("punishes one bad move harder than a plain average would", () => {
    const accuracy = gameAccuracy([100, 100, 100, 10]);

    expect(accuracy).not.toBeNull();
    expect(accuracy ?? 0).toBeLessThan((100 + 100 + 100 + 10) / 4);
  });
});
