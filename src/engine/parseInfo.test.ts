import { describe, expect, it } from "vitest";
import { parseInfoLine } from "./parseInfo.ts";

describe("parseInfoLine", () => {
  it("reads depth, centipawn score and principal variation", () => {
    const line =
      "info depth 18 seldepth 37 multipv 1 score cp 24 nodes 2634135 nps 3216282 hashfull 10 tbhits 0 time 819 pv d2d3 f8c5 e1g1";

    expect(parseInfoLine(line)).toEqual({
      depth: 18,
      multipv: 1,
      score: { kind: "cp", value: 24 },
      pv: ["d2d3", "f8c5", "e1g1"],
    });
  });

  it("reads a mate score for a secondary line", () => {
    const line = "info depth 20 multipv 2 score mate -3 nodes 10 pv h5f7 e8f7";

    expect(parseInfoLine(line)).toMatchObject({
      multipv: 2,
      score: { kind: "mate", value: -3 },
    });
  });

  it("reads a negative centipawn score", () => {
    expect(parseInfoLine("info depth 5 score cp -135 pv a2a3")).toMatchObject({
      score: { kind: "cp", value: -135 },
    });
  });

  it("defaults to the first line when multipv is absent", () => {
    expect(parseInfoLine("info depth 5 score cp 1 pv a2a3")).toMatchObject({
      multipv: 1,
    });
  });

  it.each([
    ["a lower bound", "info depth 9 multipv 1 score cp 30 lowerbound pv e2e4"],
    ["an upper bound", "info depth 9 multipv 1 score cp 30 upperbound pv e2e4"],
    ["an info string", "info string NNUE evaluation using nn-abc.nnue"],
    ["a current move report", "info depth 5 currmove e2e4 currmovenumber 1"],
    ["a line without a variation", "info depth 5 score cp 1"],
    ["a bestmove line", "bestmove e2e4 ponder e7e5"],
    ["an empty line", ""],
  ])("ignores %s", (_name, line) => {
    expect(parseInfoLine(line)).toBeNull();
  });
});
