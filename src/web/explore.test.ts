import { describe, expect, it } from "vitest";
import {
  currentFen,
  outcomeOf,
  playMove,
  resetExplore,
  startExplore,
  undoExplore,
} from "./explore.ts";
import { START_FEN } from "./testing/fixtures.ts";

const opened = () => {
  const explore = startExplore(START_FEN, "e2e4");
  if (!explore) throw new Error("e2e4 should be legal");
  return explore;
};

const sans = (explore: ReturnType<typeof startExplore>) =>
  explore?.moves.map((move) => move.san);

describe("explore", () => {
  it("starts with the first move and hands the turn to the other side", () => {
    const explore = opened();

    expect(sans(explore)).toEqual(["e4"]);
    expect(currentFen(explore)).toContain(" b ");
    expect(outcomeOf(explore)).toBeNull();
  });

  it("refuses an illegal starting move", () => {
    expect(startExplore(START_FEN, "e2e5")).toBeNull();
  });

  it("lets the user play both sides", () => {
    const replied = playMove(opened(), "e7e5");
    const next = replied && playMove(replied, "g1f3");

    expect(sans(next)).toEqual(["e4", "e5", "Nf3"]);
  });

  it("refuses a move by the side not to move", () => {
    expect(playMove(opened(), "d2d4")).toBeNull();
  });

  it("undoes one ply at a time", () => {
    const replied = playMove(opened(), "e7e5");
    const undone = replied && undoExplore(replied);

    expect(sans(undone)).toEqual(["e4"]);
    expect(undone && currentFen(undone)).toContain(" b ");
  });

  it("undoes back to the starting position", () => {
    const undone = undoExplore(opened());

    expect(undone.moves).toEqual([]);
    expect(currentFen(undone)).toBe(START_FEN);
  });

  it("resets to where exploring started", () => {
    const replied = playMove(opened(), "e7e5");

    expect(replied && resetExplore(replied).moves).toEqual([]);
  });

  it("promotes to a queen", () => {
    const explore = startExplore("8/4P3/8/8/8/8/8/k6K w - - 0 1", "e7e8");

    expect(explore?.moves[0]?.san).toBe("e8=Q");
  });

  it("reports checkmate", () => {
    const foolsMate = "rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2";

    const explore = startExplore(foolsMate, "d8h4");

    expect(explore && outcomeOf(explore)).toBe("checkmate");
  });

  it("reports stalemate", () => {
    const explore = startExplore("k7/8/1Q6/8/8/8/8/7K w - - 0 1", "b6c7");

    expect(explore && outcomeOf(explore)).toBe("draw");
  });
});
