import { describe, expect, it } from "vitest";
import { phaseOf } from "./phase.ts";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const ROOK_ENDING = "8/5pk1/8/8/8/8/4PPK1/R6r w - - 0 40";

describe("phaseOf", () => {
  it("calls the first ten moves the opening", () => {
    expect(phaseOf(START, 1)).toBe("opening");
    expect(phaseOf(START, 20)).toBe("opening");
  });

  it("calls a crowded board after ten moves the middlegame", () => {
    expect(phaseOf(START, 21)).toBe("middlegame");
  });

  it("calls a board with six or fewer pieces the endgame, even early", () => {
    expect(phaseOf(ROOK_ENDING, 60)).toBe("endgame");
    expect(phaseOf(ROOK_ENDING, 5)).toBe("endgame");
  });
});
