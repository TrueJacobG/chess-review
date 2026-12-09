import { describe, expect, it } from "vitest";
import { game } from "../testing/fixtures.ts";
import { selectGames } from "./selectGames.ts";

const games = ["a", "b", "c", "d"].map((uuid, index) =>
  game({ uuid, playedAt: `2024-01-0${index + 1}T00:00:00.000Z` }),
);
const at = new Date("2024-02-01T00:00:00.000Z");
const options = { last: 2, all: false, force: false, depth: 18 };
const uuids = (selected: { uuid: string }[]) => selected.map((g) => g.uuid);

describe("selectGames", () => {
  it("takes the newest games first", () => {
    expect(uuids(selectGames(games, new Map(), options))).toEqual(["d", "c"]);
  });

  it("skips games already analyzed at least that deep", () => {
    const reviewed = new Map([["d", { depth: 20, analyzedAt: at }]]);

    expect(uuids(selectGames(games, reviewed, options))).toEqual(["c"]);
  });

  it("redoes games that were analyzed shallower", () => {
    const reviewed = new Map([["d", { depth: 12, analyzedAt: at }]]);

    expect(uuids(selectGames(games, reviewed, options))).toEqual(["d", "c"]);
  });

  it("redoes everything when forced", () => {
    const reviewed = new Map([["d", { depth: 30, analyzedAt: at }]]);

    expect(uuids(selectGames(games, reviewed, { ...options, force: true }))).toEqual([
      "d",
      "c",
    ]);
  });

  it("covers the whole history with all", () => {
    expect(uuids(selectGames(games, new Map(), { ...options, all: true }))).toEqual([
      "d",
      "c",
      "b",
      "a",
    ]);
  });

  it("picks one game by id", () => {
    expect(uuids(selectGames(games, new Map(), { ...options, uuid: "b" }))).toEqual([
      "b",
    ]);
  });

  it("selects nothing for an unknown id", () => {
    expect(selectGames(games, new Map(), { ...options, uuid: "zzz" })).toEqual([]);
  });
});
