import { describe, expect, it } from "vitest";
import { game } from "../testing/fixtures.ts";
import { openingMoves, sanMoves } from "./openingTree.ts";

const asWhite = (pgn: string, result = "win") =>
  game({
    pgn,
    white: { username: "Player", rating: 1500, result },
    black: { username: "Opponent", rating: 1500, result: "resigned" },
  });

const asBlack = (pgn: string, result = "win") =>
  game({
    pgn,
    white: { username: "Opponent", rating: 1500, result: "resigned" },
    black: { username: "Player", rating: 1500, result },
  });

describe("sanMoves", () => {
  it("reads the moves and skips numbers, comments, variations, marks and the result", () => {
    const pgn =
      '[Event "x"]\n[Result "1-0"]\n\n1. e4 {[%clk 0:10:00]} 1... e5 2. Nf3?! $6 (2. Qh5 Nc6) 2... Nc6 3. O-O-O+ 1-0';

    expect(sanMoves(pgn)).toEqual(["e4", "e5", "Nf3", "Nc6", "O-O-O+"]);
  });
});

describe("sanMoves edge cases", () => {
  it("drops nested variations, en passant marks and reads zero castling", () => {
    const pgn =
      "1. e4 (1. d4 (1. c4 c5) d5) 1... e5 2. exd6 e.p. 2... 0-0-0+ ; a note\n3. Nf3 *";

    expect(sanMoves(pgn)).toEqual(["e4", "e5", "exd6", "O-O-O+", "Nf3"]);
  });
});

describe("openingMoves", () => {
  const games = [
    asWhite("1. e4 e5 2. Nf3 1-0"),
    asWhite("1. e4 c5 0-1", "resigned"),
    asWhite("1. d4 d5 1/2-1/2", "agreed"),
    asBlack("1. e4 e5 0-1"),
  ];

  it("counts the first moves of the player's games with the chosen color", () => {
    const node = openingMoves(games, "player", "w", []);

    expect(node.games).toBe(3);
    expect(node.moves).toEqual([
      { san: "e4", games: 2, wins: 1, draws: 0, losses: 1 },
      { san: "d4", games: 1, wins: 0, draws: 1, losses: 0 },
    ]);
  });

  it("follows a move path", () => {
    const node = openingMoves(games, "Player", "w", ["e4"]);

    expect(node.moves.map((move) => move.san)).toEqual(["c5", "e5"]);
  });

  it("counts games that end at the path but offers no move after them", () => {
    const node = openingMoves(games, "player", "w", ["d4", "d5"]);

    expect(node).toEqual({ games: 1, moves: [] });
  });

  it("leaves out games that start from a set-up position", () => {
    const setUp = asWhite(
      '[SetUp "1"]\n[FEN "8/8/8/8/8/8/8/K6k w - - 0 1"]\n\n1. Kb1 1-0',
    );

    expect(openingMoves([setUp], "player", "w", []).games).toBe(0);
  });
});
