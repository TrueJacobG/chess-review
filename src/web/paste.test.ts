import { describe, expect, it } from "vitest";
import type { PositionEvalDto } from "../shared/api.ts";
import { pastedSummary, readPgn, reviewPasted } from "./paste.ts";

const PGN = [
  '[White "Player"]',
  '[Black "Opponent"]',
  '[WhiteElo "1500"]',
  '[BlackElo "1620"]',
  '[Result "0-1"]',
  "",
  "1. f3 e5 2. g4 Qh4# 0-1",
].join("\n");

const NONE = { white: null, black: null };

const evaluation = (fen: string): PositionEvalDto => ({
  whiteWin: 50,
  score: { kind: "cp", value: 0 },
  bestUci: fen.split(" ")[1] === "b" ? "e7e5" : "e2e4",
  pv: [],
  depth: 14,
});

const parsed = () => {
  const result = readPgn(PGN);
  if (!result.ok) throw new Error(result.error);
  return result.value;
};

describe("readPgn", () => {
  it("reads moves and headers of a pasted game", () => {
    const game = parsed();

    expect(game.moves.map((move) => move.san)).toEqual(["f3", "e5", "g4", "Qh4#"]);
    expect(game.headers.Black).toBe("Opponent");
  });

  it("rejects text that is not a game", () => {
    expect(readPgn("hello there")).toEqual({ ok: false, error: "invalid-pgn" });
  });

  it("rejects an empty paste", () => {
    expect(readPgn("   ")).toEqual({ ok: false, error: "invalid-pgn" });
  });

  it("rejects variants", () => {
    const chess960 = `[Variant "Chess960"]\n${PGN}`;

    expect(readPgn(chess960)).toEqual({ ok: false, error: "unsupported-variant" });
  });

  it("accepts a standard game from a set-up position", () => {
    const fromPosition = [
      '[Variant "From Position"]',
      '[SetUp "1"]',
      '[FEN "4k3/8/8/8/8/8/4P3/4K3 w - - 0 1"]',
      "",
      "1. e4 Kd7 *",
    ].join("\n");

    const result = readPgn(fromPosition);

    expect(result.ok && result.value.moves).toHaveLength(2);
  });

  it("rejects a paste longer than any real game", () => {
    expect(readPgn(`${PGN}\n${" ".repeat(100_001)}`)).toEqual({
      ok: false,
      error: "invalid-pgn",
    });
  });
});

describe("pastedSummary", () => {
  it("describes the game from white's side", () => {
    const summary = pastedSummary(parsed().headers, "w", NONE);

    expect(summary).toMatchObject({
      color: "w",
      result: "loss",
      rating: 1500,
      opponent: "Opponent",
      opponentRating: 1620,
    });
  });

  it("describes the game from black's side", () => {
    const summary = pastedSummary(parsed().headers, "b", { white: 40, black: 90 });

    expect(summary).toMatchObject({
      color: "b",
      accuracy: { mine: 90, theirs: 40 },
      result: "win",
      rating: 1620,
      opponent: "Player",
      opponentRating: 1500,
    });
  });

  it("falls back when headers are missing", () => {
    const summary = pastedSummary({}, "w", NONE);

    expect(summary).toMatchObject({ result: "draw", opponent: "Black", rating: 0 });
  });
});

describe("reviewPasted", () => {
  it("evaluates every position once and reviews each move", async () => {
    const seen: string[] = [];
    const progress: number[] = [];

    const review = await reviewPasted(parsed().moves, {
      evaluate: async (fen) => {
        seen.push(fen);
        return evaluation(fen);
      },
      onProgress: (done) => progress.push(done),
      signal: new AbortController().signal,
      analyzedAt: "2026-12-11T00:00:00.000Z",
    });

    expect(seen).toHaveLength(5);
    expect(progress).toEqual([1, 2, 3, 4, 5]);
    expect(review.depth).toBe(14);
    expect(review.moves).toHaveLength(4);
    expect(review.moves[1]?.classification).toBe("best");
  });

  it("stops when the page is left", async () => {
    const controller = new AbortController();
    let calls = 0;

    const run = reviewPasted(parsed().moves, {
      evaluate: async (fen) => {
        calls += 1;
        controller.abort();
        return evaluation(fen);
      },
      onProgress: () => {},
      signal: controller.signal,
      analyzedAt: "2026-12-11T00:00:00.000Z",
    });

    await expect(run).rejects.toThrow("aborted");
    expect(calls).toBe(1);
  });

  it("passes engine errors on", async () => {
    const run = reviewPasted(parsed().moves, {
      evaluate: async () => {
        throw new Error("urn:chess-review:engine-missing");
      },
      onProgress: () => {},
      signal: new AbortController().signal,
      analyzedAt: "2026-12-11T00:00:00.000Z",
    });

    await expect(run).rejects.toThrow("urn:chess-review:engine-missing");
  });
});
