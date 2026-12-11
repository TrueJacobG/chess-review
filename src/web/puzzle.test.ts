import { describe, expect, it } from "vitest";
import { judgeMove } from "./puzzle.ts";

const SCHOLAR = "r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 2 3";
const CASTLE = "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1";

describe("judgeMove", () => {
  it("accepts the engine's move", () => {
    expect(judgeMove(SCHOLAR, "f3f7", "f3f7")).toBe("best");
  });

  it("rejects a legal move that is not the engine's", () => {
    expect(judgeMove(SCHOLAR, "g1e2", "f3f7")).toBe("other");
  });

  it("ignores an illegal move", () => {
    expect(judgeMove(SCHOLAR, "f3f8", "f3f7")).toBe("illegal");
  });

  it("matches castling by the king's squares", () => {
    expect(judgeMove(CASTLE, "e1g1", "e1g1")).toBe("best");
  });

  it("works for black to move", () => {
    const black = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";

    expect(judgeMove(black, "e7e5", "e7e5")).toBe("best");
  });
});
