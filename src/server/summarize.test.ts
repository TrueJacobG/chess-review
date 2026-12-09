import { describe, expect, it } from "vitest";
import { game } from "../testing/fixtures.ts";
import { summarize } from "./summarize.ts";

const reviewed = {
  depth: 18,
  analyzedAt: new Date("2024-01-01T00:00:00.000Z"),
  accuracy: { white: 91.5, black: 70 },
};

describe("summarize", () => {
  it("describes a game from the player's side", () => {
    expect(summarize(game(), "player", undefined)).toMatchObject({
      color: "w",
      result: "win",
      rating: 1500,
      opponent: "Opponent",
      opponentRating: 1480,
      analyzed: false,
    });
  });

  it("flips the view for the black player", () => {
    expect(summarize(game(), "opponent", undefined)).toMatchObject({
      color: "b",
      result: "loss",
      opponent: "Player",
      rating: 1480,
    });
  });

  it.each([
    ["agreed", "draw"],
    ["stalemate", "draw"],
    ["timeout", "loss"],
    ["resigned", "loss"],
  ])("maps the chess.com result %s to %s", (raw, expected) => {
    const played = game({ white: { username: "Player", rating: 1500, result: raw } });

    expect(summarize(played, "player", undefined)?.result).toBe(expected);
  });

  it("prefers our own accuracy over chess.com's", () => {
    const played = game({ accuracies: { white: 10, black: 20 } });

    expect(summarize(played, "player", reviewed)?.accuracy).toEqual({
      mine: 91.5,
      theirs: 70,
    });
  });

  it("falls back to chess.com accuracy before analysis", () => {
    const played = game({ accuracies: { white: 88, black: 60 } });

    expect(summarize(played, "player", undefined)?.accuracy).toEqual({
      mine: 88,
      theirs: 60,
    });
  });

  it("has no accuracy when nothing is known", () => {
    expect(summarize(game(), "player", undefined)?.accuracy).toEqual({
      mine: null,
      theirs: null,
    });
  });

  it("skips a game the player was not in", () => {
    expect(summarize(game(), "stranger", undefined)).toBeNull();
  });
});
