import { describe, expect, it } from "vitest";
import { rawGame } from "../testing/fixtures.ts";
import { createChessComClient, type FetchLike } from "./client.ts";

const userAgent = "chess-review (tester)";

const stubFetch = (respond: (url: string) => Response | Promise<Response>) => {
  const requests: { url: string; headers: Headers }[] = [];
  const fetchLike: FetchLike = async (url, init) => {
    requests.push({ url, headers: new Headers(init?.headers) });
    return respond(url);
  };
  return { fetchLike, requests };
};

describe("chess.com client", () => {
  it("lists archives for a lowercased username with a User-Agent", async () => {
    const archives = ["https://api.chess.com/pub/player/abc/games/2024/01"];
    const { fetchLike, requests } = stubFetch(() => Response.json({ archives }));
    const client = createChessComClient({ fetch: fetchLike, userAgent });

    const result = await client.listArchives("ABC");

    expect(result).toEqual({ ok: true, value: archives });
    expect(requests).toHaveLength(1);
    expect(requests[0]?.url).toBe("https://api.chess.com/pub/player/abc/games/archives");
    expect(requests[0]?.headers.get("user-agent")).toBe(userAgent);
  });

  it("fetches and parses a monthly archive", async () => {
    const { fetchLike } = stubFetch(() =>
      Response.json({ games: [rawGame(), rawGame({ rules: "chess960" })] }),
    );
    const client = createChessComClient({ fetch: fetchLike, userAgent });

    const result = await client.getArchive(
      "https://api.chess.com/pub/player/abc/games/2024/01",
    );

    expect(result.ok && result.value.games).toHaveLength(1);
    expect(result.ok && result.value.skipped).toBe(1);
  });

  it.each([
    [404, "not-found"],
    [429, "rate-limited"],
    [500, "http-error"],
    [503, "http-error"],
  ])("maps HTTP %i to %s without retrying", async (status, error) => {
    const { fetchLike, requests } = stubFetch(() => new Response(null, { status }));
    const client = createChessComClient({ fetch: fetchLike, userAgent });

    const result = await client.listArchives("abc");

    expect(result).toEqual({ ok: false, error });
    expect(requests).toHaveLength(1);
  });

  it("refuses to fetch an archive URL outside the chess.com API", async () => {
    const { fetchLike, requests } = stubFetch(() => Response.json({ games: [] }));
    const client = createChessComClient({ fetch: fetchLike, userAgent });

    const result = await client.getArchive("https://evil.example/games/2024/01");

    expect(result).toEqual({ ok: false, error: "invalid-response" });
    expect(requests).toHaveLength(0);
  });

  it("maps a thrown fetch to a network error", async () => {
    const fetchLike: FetchLike = async () => {
      throw new TypeError("fetch failed");
    };
    const client = createChessComClient({ fetch: fetchLike, userAgent });

    expect(await client.listArchives("abc")).toEqual({
      ok: false,
      error: "network",
    });
  });

  it.each([
    ["a body that is not JSON", () => new Response("<html>", { status: 200 })],
    ["JSON of the wrong shape", () => Response.json({ archives: "nope" })],
  ])("maps %s to invalid-response", async (_name, respond) => {
    const { fetchLike } = stubFetch(respond);
    const client = createChessComClient({ fetch: fetchLike, userAgent });

    expect(await client.listArchives("abc")).toEqual({
      ok: false,
      error: "invalid-response",
    });
  });
});
