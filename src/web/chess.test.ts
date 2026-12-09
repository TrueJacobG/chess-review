import { describe, expect, it } from "vitest";
import { lineToSan, squaresOf } from "./chess.ts";
import { START_FEN } from "./testing/fixtures.ts";

describe("squaresOf", () => {
  it("splits a uci move into squares", () => {
    expect(squaresOf("e2e4")).toEqual({ from: "e2", to: "e4" });
    expect(squaresOf("e7e8q")).toEqual({ from: "e7", to: "e8" });
  });
});

describe("lineToSan", () => {
  it("turns an engine line into readable moves", () => {
    expect(lineToSan(START_FEN, ["e2e4", "e7e5", "g1f3"])).toEqual(["e4", "e5", "Nf3"]);
  });

  it("stops at the first illegal move", () => {
    expect(lineToSan(START_FEN, ["e2e4", "e2e4", "g1f3"])).toEqual(["e4"]);
  });

  it("handles promotion", () => {
    expect(lineToSan("8/4P3/8/8/8/8/8/k6K w - - 0 1", ["e7e8q"])).toEqual(["e8=Q"]);
  });

  it("respects the limit", () => {
    expect(lineToSan(START_FEN, ["e2e4", "e7e5", "g1f3"], 2)).toEqual(["e4", "e5"]);
  });
});
