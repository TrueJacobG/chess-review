import { describe, expect, it } from "vitest";
import type { Player } from "../shared/player.ts";
import { pgnFileName, storedHeaders } from "./pgn.ts";
import { summary } from "./testing/fixtures.ts";

const player: Player = { site: "lichess", username: "me" };

describe("storedHeaders", () => {
  it("puts the player on their color and reads the result from it", () => {
    const headers = storedHeaders(player, summary({ color: "b", result: "loss" }));

    expect(headers).toMatchObject({
      White: "Rival",
      Black: "me",
      Result: "1-0",
      WhiteElo: "1480",
      BlackElo: "1500",
      Date: "2026.12.01",
    });
  });

  it("writes a draw the same for both colors", () => {
    expect(storedHeaders(player, summary({ color: "b", result: "draw" })).Result).toBe(
      "1/2-1/2",
    );
  });
});

describe("pgnFileName", () => {
  it("names the file after the players and the date", () => {
    expect(pgnFileName({ White: "A B", Black: "C/D", Date: "2024.01.05" })).toBe(
      "A_B-C_D-2024.01.05.pgn",
    );
  });

  it("falls back when the headers say nothing", () => {
    expect(pgnFileName({})).toBe("game.pgn");
  });
});
