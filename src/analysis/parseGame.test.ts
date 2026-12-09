import { describe, expect, it } from "vitest";
import { parseGame } from "./parseGame.ts";

const pgn = `[Event "Live Chess"]
[White "Player"]
[Black "Opponent"]
[ECO "C20"]
[ECOUrl "https://www.chess.com/openings/Kings-Pawn-Opening"]

1. e4 {[%clk 0:09:58.7]} 1... e5 {[%clk 0:09:57]} 2. Qh5 {[%clk 1:00:05]} 2... Nc6 3. Bc4 Nf6 4. Qxf7# 1-0`;

describe("parseGame", () => {
  it("lists every move with both positions", () => {
    const result = parseGame(pgn);

    expect(result.ok && result.value.moves).toHaveLength(7);
    const first = result.ok ? result.value.moves[0] : undefined;
    expect(first).toMatchObject({
      ply: 1,
      color: "w",
      san: "e4",
      uci: "e2e4",
      fenBefore: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
      fenAfter: "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1",
    });
  });

  it("alternates colors and numbers plies from one", () => {
    const result = parseGame(pgn);
    const colors = result.ok ? result.value.moves.map((move) => move.color) : [];
    const plies = result.ok ? result.value.moves.map((move) => move.ply) : [];

    expect(colors).toEqual(["w", "b", "w", "b", "w", "b", "w"]);
    expect(plies).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("reads clock comments into seconds and leaves the rest null", () => {
    const result = parseGame(pgn);
    const clocks = result.ok ? result.value.moves.map((move) => move.clockSeconds) : [];

    expect(clocks).toEqual([598.7, 597, 3605, null, null, null, null]);
  });

  it("exposes headers", () => {
    const result = parseGame(pgn);

    expect(result.ok && result.value.headers["ECO"]).toBe("C20");
  });

  it("writes a promotion into the uci move", () => {
    const result = parseGame(
      '[SetUp "1"]\n[FEN "8/P6k/8/8/8/8/8/K7 w - - 0 1"]\n\n1. a8=Q 1-0',
    );

    expect(result.ok && result.value.moves[0]?.uci).toBe("a7a8q");
  });

  it.each([["not a pgn at all"], ["1. e4 e5 2. Ke4"], [""]])(
    "rejects an unreadable game: %j",
    (broken) => {
      expect(parseGame(broken)).toEqual({ ok: false, error: "invalid-pgn" });
    },
  );
});
