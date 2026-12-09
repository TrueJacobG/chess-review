import type { z } from "zod";
import {
  type GameDetail,
  type GamesResponse,
  gameDetailSchema,
  gamesResponseSchema,
  problemSchema,
  type Stats,
  type SyncSummaryDto,
  statsSchema,
  syncSummarySchema,
} from "../shared/api.ts";

const request = async <T>(
  path: string,
  schema: z.ZodType<T>,
  method: "GET" | "POST" = "GET",
): Promise<T> => {
  const response = await fetch(new URL(path, window.location.origin), { method });
  if (!response.ok) {
    const problem = problemSchema.safeParse(await response.json().catch(() => null));
    throw new Error(problem.success ? problem.data.type : `http-${response.status}`);
  }
  return schema.parse(await response.json());
};

export const fetchGames = (): Promise<GamesResponse> =>
  request("/api/games", gamesResponseSchema);

export const fetchGame = (uuid: string): Promise<GameDetail> =>
  request(`/api/games/${encodeURIComponent(uuid)}`, gameDetailSchema);

export const analyzeGame = (uuid: string): Promise<GameDetail> =>
  request(`/api/games/${encodeURIComponent(uuid)}/analyze`, gameDetailSchema, "POST");

export const syncGames = (): Promise<SyncSummaryDto> =>
  request("/api/sync", syncSummarySchema, "POST");

export const fetchStats = (): Promise<Stats> => request("/api/stats", statsSchema);
