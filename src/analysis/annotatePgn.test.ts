import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import { moveOf } from "../testing/fixtures.ts";
import { annotatePgn } from "./annotatePgn.ts";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const AFTER_E4 = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";

const headers = { White: "Player", Black: "Opponent", Result: "1-0" };

const e4 = moveOf({
  ply: 1,
  color: "w",
  san: "e4",
  fenBefore: START,
  scoreAfter: { kind: "cp", value: 35 },
  clockSeconds: 3599,
  classification: "best",
});

const opening = [
  e4,
  moveOf({
    ply: 2,
    color: "b",
    san: "f6",
    fenBefore: AFTER_E4,
    scoreAfter: { kind: "cp", value: 120 },
    clockSeconds: null,
    bestPv: ["e7e5", "g1f3", "b8c6"],
    classification: "mistake",
  }),
];

describe("annotatePgn", () => {
  it("writes headers, evals, clocks, a mark and the better line", () => {
    const pgn = annotatePgn({
      headers,
      engine: "Stockfish 17",
      depth: 18,
      moves: opening,
    });

    expect(pgn).toBe(
      [
        '[White "Player"]',
        '[Black "Opponent"]',
        '[Result "1-0"]',
        '[Annotator "chess-review (Stockfish 17, depth 18)"]',
        "",
        "1. e4 {[%eval 0.35] [%clk 0:59:59]} 1... f6 $2 {[%eval 1.20]} (1... e5 2. Nf3 Nc6) 1-0",
        "",
      ].join("\n"),
    );
  });

  it("produces a PGN that a chess library reads back", () => {
    const board = new Chess();

    board.loadPgn(annotatePgn({ headers, engine: "Fake", depth: 12, moves: opening }));

    expect(board.history()).toEqual(["e4", "f6"]);
    expect(board.getHeaders()).toMatchObject({ White: "Player", Result: "1-0" });
  });

  it("writes mate scores and escapes quotes in headers", () => {
    const pgn = annotatePgn({
      headers: { Event: 'The "big" one' },
      engine: "Fake",
      depth: 12,
      moves: [{ ...e4, scoreAfter: { kind: "mate", value: -3 } }],
    });

    expect(pgn).toContain('[Event "The \\"big\\" one"]');
    expect(pgn).toContain("[%eval #-3]");
    expect(pgn.trimEnd().endsWith("*")).toBe(true);
  });
});
