import { describe, expect, it } from "vitest";
import { formatScore, moveLabel, moverWin } from "./format.ts";
import { move } from "./testing/fixtures.ts";

type Score = Parameters<typeof formatScore>[0];

describe("formatScore", () => {
  it.each<[Score, string]>([
    [{ kind: "cp", value: 35 }, "+0.35"],
    [{ kind: "cp", value: -120 }, "-1.20"],
    [{ kind: "cp", value: 0 }, "0.00"],
    [{ kind: "mate", value: 3 }, "M3"],
    [{ kind: "mate", value: -2 }, "-M2"],
    [{ kind: "mate", value: 0 }, "mate"],
  ])("formats score number %#", (score, text) => {
    expect(formatScore(score)).toBe(text);
  });
});

describe("moverWin", () => {
  it("reports the chance from the mover's side", () => {
    expect(moverWin(70, "w")).toBe(70);
    expect(moverWin(70, "b")).toBe(30);
  });
});

describe("moveLabel", () => {
  it("numbers white and black moves", () => {
    expect(moveLabel(move({ ply: 3, color: "w", san: "Nf3" }))).toBe("2. Nf3");
    expect(moveLabel(move({ ply: 4, color: "b", san: "Nc6" }))).toBe("2... Nc6");
  });
});
