import { describe, expect, it } from "vitest";
import { parsePlayer } from "./player.ts";

describe("parsePlayer", () => {
  it("lowercases a plain username on the given site", () => {
    expect(parsePlayer("  Some_Player ", "chesscom")).toEqual({
      site: "chesscom",
      username: "some_player",
    });
  });

  it("reads a chess.com profile link", () => {
    expect(parsePlayer("https://www.chess.com/member/SomePlayer?tab=x", "lichess")).toEqual(
      { site: "chesscom", username: "someplayer" },
    );
  });

  it("reads a Lichess profile link whatever site is picked", () => {
    expect(parsePlayer("https://lichess.org/@/SomePlayer/all", "chesscom")).toEqual({
      site: "lichess",
      username: "someplayer",
    });
  });

  it("allows two-letter Lichess names but not chess.com ones", () => {
    expect(parsePlayer("ab", "lichess")).toEqual({ site: "lichess", username: "ab" });
    expect(parsePlayer("ab", "chesscom")).toBeNull();
  });

  it.each(["", "has space", "../etc", "a".repeat(31)])("rejects %j", (raw) => {
    expect(parsePlayer(raw, "lichess")).toBeNull();
    expect(parsePlayer(raw, "chesscom")).toBeNull();
  });
});
