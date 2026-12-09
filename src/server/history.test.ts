import { describe, expect, it } from "vitest";
import type { Game } from "../chesscom/game.ts";
import { gamesQuerySchema } from "../shared/api.ts";
import { game } from "../testing/fixtures.ts";
import { buildHistory, pageOf } from "./history.ts";

const played = (uuid: string, day: number, overrides: Partial<Game> = {}) =>
  game({
    uuid,
    playedAt: `2024-01-${String(day).padStart(2, "0")}T00:00:00.000Z`,
    ...overrides,
  });

const asWhite = (rating: number, result = "win") => ({
  white: { username: "Player", rating, result },
});

const query = (raw: Record<string, string> = {}) => gamesQuerySchema.parse(raw);

describe("buildHistory", () => {
  it("lists the player's games newest first with the rating change per time class", () => {
    const history = buildHistory(
      [
        played("a", 1, asWhite(1500)),
        played("b", 2, { ...asWhite(1100), timeClass: "blitz" }),
        played("c", 3, asWhite(1512)),
      ],
      "player",
      new Map(),
    );

    expect(history.map((g) => [g.uuid, g.ratingChange])).toEqual([
      ["c", 12],
      ["b", null],
      ["a", null],
    ]);
  });

  it("leaves out games the player did not play", () => {
    expect(buildHistory([played("a", 1)], "someone", new Map())).toEqual([]);
  });
});

describe("pageOf", () => {
  const history = buildHistory(
    [
      played("a", 1, asWhite(1500)),
      played("b", 2, { ...asWhite(1500, "resigned"), timeClass: "blitz" }),
      played("c", 3, { black: { username: "Magnus_Fan", rating: 1, result: "lose" } }),
    ],
    "player",
    new Map([
      ["a", { depth: 12, analyzedAt: new Date(0), accuracy: { white: 80, black: 70 } }],
    ]),
  );

  it("pages through the history and says where the next page starts", () => {
    expect(pageOf(history, query({ limit: "2" }))).toMatchObject({
      total: 3,
      nextOffset: 2,
    });
    expect(pageOf(history, query({ offset: "2", limit: "2" }))).toMatchObject({
      games: [{ uuid: "a" }],
      nextOffset: null,
    });
  });

  it.each([
    [{ timeClass: "blitz" }, ["b"]],
    [{ result: "loss" }, ["b"]],
    [{ analyzed: "yes" }, ["a"]],
    [{ analyzed: "no" }, ["c", "b"]],
    [{ color: "b" }, []],
    [{ opponent: "magnus" }, ["c"]],
  ])("filters by %j", (filter, uuids) => {
    expect(pageOf(history, query(filter)).games.map((g) => g.uuid)).toEqual(uuids);
  });
});
