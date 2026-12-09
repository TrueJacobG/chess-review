import { z } from "zod";
import { err, ok, type Result } from "../result.ts";
import { type Archive, parseArchive } from "./parseArchive.ts";

export type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

export type ClientError =
  | "not-found"
  | "rate-limited"
  | "http-error"
  | "network"
  | "invalid-response";

export type ChessComClient = {
  listArchives(username: string): Promise<Result<string[], ClientError>>;
  getArchive(url: string): Promise<Result<Archive, ClientError>>;
};

type ClientOptions = {
  fetch: FetchLike;
  userAgent: string;
  timeoutMs?: number;
};

const API = "https://api.chess.com/pub/player/";
const archiveList = z.object({ archives: z.array(z.string()) });

export const createChessComClient = ({
  fetch,
  userAgent,
  timeoutMs = 30_000,
}: ClientOptions): ChessComClient => {
  const getJson = async (url: string): Promise<Result<unknown, ClientError>> => {
    let response: Response;
    try {
      response = await fetch(url, {
        headers: { "User-Agent": userAgent, Accept: "application/json" },
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch {
      return err("network");
    }
    if (response.status === 404) return err("not-found");
    if (response.status === 429) return err("rate-limited");
    if (!response.ok) return err("http-error");
    try {
      return ok(await response.json());
    } catch {
      return err("invalid-response");
    }
  };

  return {
    listArchives: async (username) => {
      const body = await getJson(
        `${API}${encodeURIComponent(username.toLowerCase())}/games/archives`,
      );
      if (!body.ok) return body;
      const parsed = archiveList.safeParse(body.value);
      return parsed.success ? ok(parsed.data.archives) : err("invalid-response");
    },
    getArchive: async (url) => {
      if (!url.startsWith(API)) return err("invalid-response");
      const body = await getJson(url);
      if (!body.ok) return body;
      return parseArchive(body.value);
    },
  };
};
