import { describe, expect, it } from "vitest";
import { winPercent } from "./winPercent.ts";

describe("winPercent", () => {
  it("is an even game at zero centipawns", () => {
    expect(winPercent({ kind: "cp", value: 0 })).toBe(50);
  });

  it("gives about 59% for a one pawn lead", () => {
    expect(winPercent({ kind: "cp", value: 100 })).toBeCloseTo(59.1, 1);
  });

  it("is symmetric between the two sides", () => {
    const ahead = winPercent({ kind: "cp", value: 250 });
    const behind = winPercent({ kind: "cp", value: -250 });

    expect(ahead + behind).toBeCloseTo(100, 6);
  });

  it("grows with the advantage and stays inside 0 to 100", () => {
    const values = [-3000, -300, 0, 300, 3000].map((value) =>
      winPercent({ kind: "cp", value }),
    );

    expect(values).toEqual([...values].sort((a, b) => a - b));
    expect(values.every((value) => value >= 0 && value <= 100)).toBe(true);
  });

  it.each([
    [3, 100],
    [1, 100],
    [-2, 0],
    [0, 0],
  ])("treats mate %i for the side to move as %i", (value, expected) => {
    expect(winPercent({ kind: "mate", value })).toBe(expected);
  });
});
