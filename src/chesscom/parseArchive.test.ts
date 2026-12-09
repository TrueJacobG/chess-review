import { describe, expect, it } from "vitest";
import { game, rawGame } from "../testing/fixtures.ts";
import { parseArchive } from "./parseArchive.ts";

describe("parseArchive", () => {
  it("maps a standard chess game to the domain shape", () => {
    const result = parseArchive({ games: [rawGame()] });

    expect(result).toEqual({
      ok: true,
      value: {
        games: [
          game({
            pgn: '[Event "Live Chess"]\n[White "Player"]\n\n1. e4 e5 1-0',
          }),
        ],
        skipped: 0,
      },
    });
  });

  it("keeps accuracies when chess.com has computed them", () => {
    const result = parseArchive({
      games: [rawGame({ accuracies: { white: 91.5, black: 78.25 } })],
    });

    expect(result.ok && result.value.games[0]?.accuracies).toEqual({
      white: 91.5,
      black: 78.25,
    });
  });

  it("leaves finalFen null when the game has none", () => {
    const { fen: _fen, ...withoutFen } = rawGame();

    const result = parseArchive({ games: [withoutFen] });

    expect(result.ok && result.value.games[0]?.finalFen).toBeNull();
  });

  it("skips non-standard variants and counts them", () => {
    const result = parseArchive({
      games: [
        rawGame({ rules: "chess960", uuid: "a" }),
        rawGame({ rules: "bughouse", uuid: "b" }),
        rawGame({ uuid: "c" }),
      ],
    });

    expect(result.ok && result.value.games.map((g) => g.uuid)).toEqual(["c"]);
    expect(result.ok && result.value.skipped).toBe(2);
  });

  it("returns an empty archive for an empty month", () => {
    expect(parseArchive({ games: [] })).toEqual({
      ok: true,
      value: { games: [], skipped: 0 },
    });
  });

  it("ignores fields it does not know about", () => {
    const result = parseArchive({
      games: [rawGame({ tcn: "mC0Kgv", initial_setup: "x", future_field: 1 })],
    });

    expect(result.ok).toBe(true);
  });

  it.each([
    ["games is not an array", { games: "nope" }],
    ["payload is not an object", null],
    ["a game has no pgn", { games: [{ ...rawGame(), pgn: undefined }] }],
    ["end_time is not a number", { games: [rawGame({ end_time: "soon" })] }],
  ])("rejects the payload when %s", (_name, payload) => {
    expect(parseArchive(payload)).toEqual({
      ok: false,
      error: "invalid-response",
    });
  });
});
