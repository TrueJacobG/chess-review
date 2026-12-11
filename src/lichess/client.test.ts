import { describe, expect, it } from "vitest";
import type { FetchLike } from "../sync/source.ts";
import { createLichessClient } from "./client.ts";

const userAgent = "chess-review (tester)";
const now = () => new Date("2024-03-10T12:00:00.000Z");

const stubFetch = (respond: (url: string) => Response) => {
  const requests: { url: string; headers: Headers }[] = [];
  const fetchLike: FetchLike = async (url, init) => {
    requests.push({ url, headers: new Headers(init?.headers) });
    return respond(url);
  };
  return { fetchLike, requests };
};

const game = JSON.stringify({
  id: "AbCd1234",
  rated: true,
  variant: "standard",
  speed: "blitz",
  lastMoveAt: Date.UTC(2024, 1, 3),
  status: "mate",
  winner: "black",
  players: { white: { user: { name: "Player" } }, black: { user: { name: "Opponent" } } },
  pgn: "1. f3 e5 2. g4 Qh4# 0-1",
});

describe("Lichess client", () => {
  it("lists every month from account creation to now", async () => {
    const { fetchLike, requests } = stubFetch(() =>
      Response.json({ id: "player", createdAt: Date.UTC(2023, 11, 20) }),
    );
    const client = createLichessClient({ fetch: fetchLike, userAgent, now });

    const months = await client.listMonths("Player");

    expect(months).toEqual({
      ok: true,
      value: ["2023-12", "2024-01", "2024-02", "2024-03"],
    });
    expect(requests[0]?.url).toBe("https://lichess.org/api/user/player");
    expect(requests[0]?.headers.get("user-agent")).toBe(userAgent);
  });

  it("starts the month list at 2013 for older accounts", async () => {
    const { fetchLike } = stubFetch(() =>
      Response.json({ id: "player", createdAt: Date.UTC(2011, 5, 1) }),
    );
    const client = createLichessClient({
      fetch: fetchLike,
      userAgent,
      now: () => new Date("2013-02-10T00:00:00.000Z"),
    });

    expect(await client.listMonths("player")).toEqual({
      ok: true,
      value: ["2013-01", "2013-02"],
    });
  });

  it("downloads one month of games as NDJSON", async () => {
    const { fetchLike, requests } = stubFetch(() => new Response(`${game}\n`));
    const client = createLichessClient({ fetch: fetchLike, userAgent, now });

    const month = await client.getMonth("Player", "2024-02");

    expect(month.ok && month.value.games.map((g) => g.uuid)).toEqual(["AbCd1234"]);
    const url = new URL(requests[0]?.url ?? "");
    expect(url.pathname).toBe("/api/games/user/player");
    expect(url.searchParams.get("since")).toBe(String(Date.UTC(2024, 1, 1)));
    expect(url.searchParams.get("until")).toBe(String(Date.UTC(2024, 2, 1) - 1));
    expect(url.searchParams.get("pgnInJson")).toBe("true");
    expect(url.searchParams.get("clocks")).toBe("true");
    expect(url.searchParams.get("ongoing")).toBe("true");
    expect(url.searchParams.get("lastFen")).toBe("true");
    expect(requests[0]?.headers.get("accept")).toBe("application/x-ndjson");
  });

  it.each([
    [404, "not-found"],
    [429, "rate-limited"],
    [500, "http-error"],
  ])("maps HTTP %i to %s", async (status, error) => {
    const { fetchLike } = stubFetch(() => new Response(null, { status }));
    const client = createLichessClient({ fetch: fetchLike, userAgent, now });

    expect(await client.listMonths("player")).toEqual({ ok: false, error });
    expect(await client.getMonth("player", "2024-01")).toEqual({ ok: false, error });
  });

  it("reports a network failure", async () => {
    const client = createLichessClient({
      fetch: async () => {
        throw new Error("offline");
      },
      userAgent,
      now,
    });

    expect(await client.listMonths("player")).toEqual({ ok: false, error: "network" });
  });

  it("rejects a profile without a creation date", async () => {
    const { fetchLike } = stubFetch(() => Response.json({ id: "player" }));
    const client = createLichessClient({ fetch: fetchLike, userAgent, now });

    expect(await client.listMonths("player")).toEqual({
      ok: false,
      error: "invalid-response",
    });
  });
});
