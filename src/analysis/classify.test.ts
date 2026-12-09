import { describe, expect, it } from "vitest";
import { classifyMove } from "./classify.ts";

describe("classifyMove", () => {
  it("calls the engine's choice best, whatever the numbers say", () => {
    expect(classifyMove({ winDrop: 12, isBest: true })).toBe("best");
  });

  it.each([
    [-5, "good"],
    [0, "good"],
    [9.99, "good"],
    [10, "inaccuracy"],
    [19.99, "inaccuracy"],
    [20, "mistake"],
    [29.99, "mistake"],
    [30, "blunder"],
    [80, "blunder"],
  ])("rates a win-probability drop of %s as %s", (winDrop, expected) => {
    expect(classifyMove({ winDrop, isBest: false })).toBe(expected);
  });
});
