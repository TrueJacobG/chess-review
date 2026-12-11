import { describe, expect, it } from "vitest";
import { parseExport } from "./parseExport.ts";

const PGN =
  '[Event "Rated blitz game"]\n[Opening "Sicilian Defense: Najdorf"]\n\n1. e4 c5 1-0';

const exported = (overrides: Record<string, unknown> = {}) => ({
  id: "AbCd1234",
  rated: true,
  variant: "standard",
  speed: "blitz",
  createdAt: 1_700_000_000_000,
  lastMoveAt: 1_700_000_300_000,
  status: "resign",
  winner: "white",
  players: {
    white: { user: { name: "Player" }, rating: 1500, analysis: { accuracy: 91 } },
    black: { user: { name: "Opponent" }, rating: 1480, analysis: { accuracy: 74 } },
  },
  clock: { initial: 180, increment: 2 },
  lastFen: "8/8/8/8/8/8/8/8 w - - 0 1",
  pgn: PGN,
  ...overrides,
});

const ndjson = (...games: object[]) =>
  `${games.map((g) => JSON.stringify(g)).join("\n")}\n`;

const parsed = (...games: object[]) => {
  const result = parseExport(ndjson(...games));
  if (!result.ok) throw new Error(result.error);
  return result.value;
};

describe("parseExport", () => {
  it("turns a Lichess game into a stored game", () => {
    const { games, skipped } = parsed(exported());

    expect(skipped).toBe(0);
    expect(parsed(exported()).complete).toBe(true);
    expect(games).toEqual([
      {
        uuid: "AbCd1234",
        site: "lichess",
        url: "https://lichess.org/AbCd1234",
        playedAt: "2023-11-14T22:18:20.000Z",
        timeControl: "180+2",
        timeClass: "blitz",
        rated: true,
        white: { username: "Player", rating: 1500, result: "win" },
        black: { username: "Opponent", rating: 1480, result: "resign" },
        accuracies: { white: 91, black: 74 },
        pgn: PGN,
        finalFen: "8/8/8/8/8/8/8/8 w - - 0 1",
      },
    ]);
  });

  it("marks both sides of a draw as drawn", () => {
    const [game] = parsed(exported({ status: "stalemate", winner: undefined })).games;

    expect(game?.white.result).toBe("stalemate");
    expect(game?.black.result).toBe("stalemate");
  });

  it("calls any other draw agreed", () => {
    const [game] = parsed(exported({ status: "draw", winner: undefined })).games;

    expect(game?.white.result).toBe("agreed");
  });

  it.each([
    ["ultraBullet", "bullet"],
    ["bullet", "bullet"],
    ["rapid", "rapid"],
    ["classical", "rapid"],
    ["correspondence", "daily"],
  ])("files %s games under %s", (speed, timeClass) => {
    const [game] = parsed(exported({ speed })).games;

    expect(game?.timeClass).toBe(timeClass);
  });

  it("writes correspondence time controls in days per move", () => {
    const [game] = parsed(
      exported({ speed: "correspondence", clock: undefined, daysPerTurn: 3 }),
    ).games;

    expect(game?.timeControl).toBe("1/259200");
  });

  it("names engine and anonymous opponents", () => {
    const [game] = parsed(
      exported({
        players: {
          white: { user: { name: "Player" }, rating: 1500 },
          black: { aiLevel: 4 },
        },
      }),
    ).games;

    expect(game?.black).toEqual({
      username: "Stockfish level 4",
      rating: 0,
      result: "resign",
    });
    expect(game?.accuracies).toBeNull();
  });

  it("skips variants, set-up positions and games that never started", () => {
    const { games, skipped } = parsed(
      exported({ variant: "chess960" }),
      exported({ variant: "fromPosition" }),
      exported({ status: "aborted", winner: undefined }),
      exported({ id: "Kept1234" }),
    );

    expect(games.map((game) => game.uuid)).toEqual(["Kept1234"]);
    expect(skipped).toBe(3);
  });

  it("leaves out games still being played and marks the month unfinished", () => {
    const month = parsed(
      exported({ status: "started", winner: undefined }),
      exported({ id: "Done1234" }),
    );

    expect(month.games.map((game) => game.uuid)).toEqual(["Done1234"]);
    expect(month.skipped).toBe(0);
    expect(month.complete).toBe(false);
  });

  it("reads an empty export", () => {
    expect(parseExport("")).toEqual({
      ok: true,
      value: { games: [], skipped: 0, complete: true },
    });
  });

  it("rejects a line that is not a game", () => {
    expect(parseExport('{"nope": true}\n')).toEqual({
      ok: false,
      error: "invalid-response",
    });
  });
});
