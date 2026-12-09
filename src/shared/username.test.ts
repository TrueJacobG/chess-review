import { describe, expect, it } from "vitest";
import { parseUsername } from "./username.ts";

describe("parseUsername", () => {
  it("lowercases a plain username", () => {
    expect(parseUsername("  Some_Player ")).toBe("some_player");
  });

  it("reads a profile link", () => {
    expect(parseUsername("https://www.chess.com/member/SomePlayer?tab=x")).toBe(
      "someplayer",
    );
  });

  it.each(["", "ab", "has space", "../etc", "a".repeat(26)])("rejects %j", (raw) => {
    expect(parseUsername(raw)).toBeNull();
  });
});
