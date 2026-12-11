import { z } from "zod";
import type { ClientError, FetchLike } from "../chesscom/client.ts";
import { err, ok, type Result } from "../result.ts";
import type { GameSource } from "../sync/source.ts";
import { parseExport } from "./parseExport.ts";

type ClientOptions = {
  fetch: FetchLike;
  userAgent: string;
  now: () => Date;
  timeoutMs?: number;
};

const API = "https://lichess.org/api";
const profile = z.object({ createdAt: z.number() });
const EXPORT_FLAGS = {
  pgnInJson: "true",
  clocks: "true",
  accuracy: "true",
  opening: "true",
};

const monthKey = (year: number, monthIndex: number) =>
  `${year}-${String(monthIndex + 1).padStart(2, "0")}`;

export const monthsBetween = (from: Date, to: Date): string[] => {
  const first = from.getUTCFullYear() * 12 + from.getUTCMonth();
  const last = to.getUTCFullYear() * 12 + to.getUTCMonth();
  return Array.from({ length: Math.max(0, last - first + 1) }, (_, index) =>
    monthKey(Math.floor((first + index) / 12), (first + index) % 12),
  );
};

const windowOf = (month: string) => {
  const [year, monthNumber] = month.split("-").map(Number);
  const since = Date.UTC(year ?? 0, (monthNumber ?? 1) - 1, 1);
  const until = Date.UTC(year ?? 0, monthNumber ?? 1, 1) - 1;
  return { since: String(since), until: String(until) };
};

export const createLichessClient = ({
  fetch,
  userAgent,
  now,
  timeoutMs = 120_000,
}: ClientOptions): GameSource => {
  const get = async (
    url: string,
    accept: string,
  ): Promise<Result<string, ClientError>> => {
    let response: Response;
    try {
      response = await fetch(url, {
        headers: { "User-Agent": userAgent, Accept: accept },
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch {
      return err("network");
    }
    if (response.status === 404) return err("not-found");
    if (response.status === 429) return err("rate-limited");
    if (!response.ok) return err("http-error");
    try {
      return ok(await response.text());
    } catch {
      return err("network");
    }
  };

  const userPath = (username: string) => encodeURIComponent(username.toLowerCase());

  return {
    listMonths: async (username) => {
      const body = await get(`${API}/user/${userPath(username)}`, "application/json");
      if (!body.ok) return body;
      try {
        const parsed = profile.safeParse(JSON.parse(body.value));
        return parsed.success
          ? ok(monthsBetween(new Date(parsed.data.createdAt), now()))
          : err("invalid-response");
      } catch {
        return err("invalid-response");
      }
    },
    getMonth: async (username, month) => {
      const query = new URLSearchParams({ ...windowOf(month), ...EXPORT_FLAGS });
      const body = await get(
        `${API}/games/user/${userPath(username)}?${query}`,
        "application/x-ndjson",
      );
      return body.ok ? parseExport(body.value) : body;
    },
  };
};
