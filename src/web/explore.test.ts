import { describe, expect, it } from "vitest";
import {
  currentFen,
  engineMove,
  playerMove,
  resetExplore,
  startExplore,
  turnOf,
  undoExplore,
} from "./explore.ts";
import { START_FEN } from "./testing/fixtures.ts";

const opened = () => {
  const explore = startExplore(START_FEN, "e2e4");
  if (!explore) throw new Error("e2e4 should be legal");
  return explore;
};

describe("explore", () => {
  it("starts with the player's move and gives the engine the next turn", () => {
    const explore = opened();

    expect(explore.you).toBe("w");
    expect(explore.moves.map((move) => move.san)).toEqual(["e4"]);
    expect(turnOf(explore)).toEqual({ kind: "engine" });
    expect(currentFen(explore)).toContain(" b ");
  });

  it("refuses an illegal starting move", () => {
    expect(startExplore(START_FEN, "e2e5")).toBeNull();
  });

  it("plays the engine's reply, then lets the player move again", () => {
    const replied = engineMove(opened(), "e7e5");
    const next = replied && playerMove(replied, "g1f3");

    expect(replied && turnOf(replied)).toEqual({ kind: "you" });
    expect(next?.moves.map((move) => [move.san, move.by])).toEqual([
      ["e4", "you"],
      ["e5", "engine"],
      ["Nf3", "you"],
    ]);
  });

  it("ignores moves out of turn", () => {
    expect(playerMove(opened(), "d2d4")).toBeNull();
    const replied = engineMove(opened(), "e7e5");
    expect(replied && engineMove(replied, "d7d5")).toBeNull();
  });

  it("undoes the player's move together with the engine's reply", () => {
    const replied = engineMove(opened(), "e7e5");
    const next = replied && playerMove(replied, "g1f3");
    const answered = next && engineMove(next, "b8c6");

    const undone = answered && undoExplore(answered);

    expect(undone?.moves.map((move) => move.san)).toEqual(["e4", "e5"]);
    expect(undone && turnOf(undone)).toEqual({ kind: "you" });
  });

  it("undoes a move the engine has not answered yet", () => {
    const replied = engineMove(opened(), "e7e5");
    const next = replied && playerMove(replied, "g1f3");

    expect(next && undoExplore(next).moves.map((move) => move.san)).toEqual(["e4", "e5"]);
  });

  it("undoes back to the starting position", () => {
    const undone = undoExplore(opened());

    expect(undone.moves).toEqual([]);
    expect(currentFen(undone)).toBe(START_FEN);
    expect(turnOf(undone)).toEqual({ kind: "you" });
  });

  it("resets to where exploring started", () => {
    const replied = engineMove(opened(), "e7e5");

    expect(replied && resetExplore(replied).moves).toEqual([]);
  });

  it("promotes to a queen", () => {
    const explore = startExplore("8/4P3/8/8/8/8/8/k6K w - - 0 1", "e7e8");

    expect(explore?.moves[0]?.san).toBe("e8=Q");
  });

  it("reports checkmate", () => {
    const foolsMate = "rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2";

    const explore = startExplore(foolsMate, "d8h4");

    expect(explore && turnOf(explore)).toEqual({ kind: "over", result: "checkmate" });
  });

  it("reports stalemate", () => {
    const explore = startExplore("k7/8/1Q6/8/8/8/8/7K w - - 0 1", "b6c7");

    expect(explore && turnOf(explore)).toEqual({ kind: "over", result: "draw" });
  });
});
