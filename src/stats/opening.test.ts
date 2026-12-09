import { describe, expect, it } from "vitest";
import { openingFamily } from "./opening.ts";

const pgnWith = (slug: string) =>
  `[Event "x"]\n[ECOUrl "https://www.chess.com/openings/${slug}"]\n\n1. e4 e5`;

describe("openingFamily", () => {
  it.each([
    ["Sicilian-Defense-Open-Najdorf-Variation-6.Bg5-e6", "Sicilian Defense"],
    ["Queens-Pawn-Opening-Accelerated-London-System", "Queens Pawn Opening"],
    ["Italian-Game-Two-Knights-Defense", "Italian Game"],
    ["Caro-Kann-Defense-Advance-Variation-3...c5-4.dxc5", "Caro Kann Defense"],
    ["Scotch-Game", "Scotch Game"],
  ])("groups %s under %s", (slug, family) => {
    expect(openingFamily(pgnWith(slug))).toBe(family);
  });

  it("keeps the first words when no family word is present", () => {
    expect(openingFamily(pgnWith("Nimzo-Larsen-Attack-Classical"))).toBe(
      "Nimzo Larsen Attack",
    );
    expect(openingFamily(pgnWith("Hungarian-Reversed-Dutch-Variation"))).toBe(
      "Hungarian Reversed Dutch",
    );
  });

  it("reports a game without opening data", () => {
    expect(openingFamily('[Event "x"]\n\n1. e4 e5')).toBe("Unknown opening");
  });
});
