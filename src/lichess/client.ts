import { z } from "zod";
import { err, ok } from "../result.ts";
import { createHttp } from "../sync/http.ts";
import { type FetchLike, type GameSource, monthStart } from "../sync/source.ts";
import { parseExport } from "./parseExport.ts";

type ClientOptions = { fetch: FetchLike; userAgent: string; now: () => Date };

const API = "https://lichess.org/api";
const FIRST_EXPORTABLE = new Date(Date.UTC(2013, 0, 1));
const profile = z.object({ createdAt: z.number() });
const EXPORT_FLAGS = {
  pgnInJson: "true",
  clocks: "true",
  accuracy: "true",
  lastFen: "true",
  ongoing: "true",
};

const monthKey = (index: number) =>
  `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;

export const monthsBetween = (from: Date, to: Date): string[] => {
  const start = from < FIRST_EXPORTABLE ? FIRST_EXPORTABLE : from;
  const first = start.getUTCFullYear() * 12 + start.getUTCMonth();
  const last = to.getUTCFullYear() * 12 + to.getUTCMonth();
  return Array.from({ length: Math.max(0, last - first + 1) }, (_, index) =>
    monthKey(first + index),
  );
};

const parseProfile = (text: string) => {
  try {
    return profile.safeParse(JSON.parse(text)).data ?? null;
  } catch {
    return null;
  }
};

const userPath = (username: string) => encodeURIComponent(username.toLowerCase());

export const createLichessClient = ({ now, ...options }: ClientOptions): GameSource => {
  const http = createHttp(options);
  return {
    listMonths: async (username) => {
      const body = await http(`${API}/user/${userPath(username)}`, "application/json");
      if (!body.ok) return body;
      const user = parseProfile(body.value);
      return user
        ? ok(monthsBetween(new Date(user.createdAt), now()))
        : err("invalid-response");
    },
    getMonth: async (username, month) => {
      const query = new URLSearchParams({
        since: String(monthStart(month)),
        until: String(monthStart(month, 1) - 1),
        ...EXPORT_FLAGS,
      });
      const body = await http(
        `${API}/games/user/${userPath(username)}?${query}`,
        "application/x-ndjson",
      );
      return body.ok ? parseExport(body.value) : body;
    },
  };
};
