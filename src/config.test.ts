import { describe, expect, it } from "vitest";
import { loadConfig } from "./config.ts";

describe("loadConfig", () => {
  it("uses sensible defaults when only a username is given", () => {
    const result = loadConfig({ env: {}, flags: { username: "Player" } });

    expect(result).toMatchObject({
      ok: true,
      value: {
        username: "player",
        site: "chesscom",
        dbPath: "data/chess-review.db",
        userAgent: "chess-review/0.1.0 (+https://github.com/TrueJacobG/chess-review)",
      },
    });
  });

  it("takes the site from the flag", () => {
    const result = loadConfig({
      env: {},
      flags: { username: "Player", site: "lichess" },
    });

    expect(result).toMatchObject({
      ok: true,
      value: { username: "player", site: "lichess" },
    });
  });

  it("takes the site from a Lichess profile link", () => {
    const result = loadConfig({
      env: {},
      flags: { username: "https://lichess.org/@/SomePlayer" },
    });

    expect(result).toMatchObject({
      ok: true,
      value: { username: "someplayer", site: "lichess" },
    });
  });

  it("rejects an unknown site", () => {
    const result = loadConfig({ env: {}, flags: { username: "player", site: "fics" } });

    expect(!result.ok && result.error[0]).toContain("site");
  });

  it("reads everything from environment variables", () => {
    const result = loadConfig({
      env: {
        CHESS_REVIEW_USERNAME: "some_player",
        CHESS_REVIEW_DB: "/tmp/games.db",
        CHESS_REVIEW_CONTACT: "me@example.com",
      },
      flags: {},
    });

    expect(result).toMatchObject({
      ok: true,
      value: { username: "some_player", dbPath: "/tmp/games.db" },
    });
    expect(result.ok && result.value.userAgent).toContain("me@example.com");
  });

  it("lets flags override environment variables", () => {
    const result = loadConfig({
      env: { CHESS_REVIEW_USERNAME: "from_env", CHESS_REVIEW_DB: "env.db" },
      flags: { username: "from_flag", db: "flag.db" },
    });

    expect(result).toMatchObject({
      ok: true,
      value: { username: "from_flag", dbPath: "flag.db" },
    });
  });

  it.each([
    "https://www.chess.com/member/SomePlayer",
    "https://www.chess.com/member/SomePlayer/",
    "chess.com/member/SomePlayer?tab=stats",
  ])("accepts a profile link: %s", (link) => {
    const result = loadConfig({ env: {}, flags: { username: link } });

    expect(result.ok && result.value.username).toBe("someplayer");
  });

  it("ignores a blank environment variable", () => {
    const result = loadConfig({
      env: { CHESS_REVIEW_USERNAME: "  " },
      flags: {},
    });

    expect(result.ok && result.value.username).toBeNull();
  });

  it.each(["ab", "has space", "../etc/passwd", "a".repeat(26), "emoji🙂name"])(
    "rejects the invalid username %j",
    (username) => {
      const result = loadConfig({ env: {}, flags: { username } });

      expect(result.ok).toBe(false);
      expect(!result.ok && result.error[0]).toContain("username");
    },
  );
});
