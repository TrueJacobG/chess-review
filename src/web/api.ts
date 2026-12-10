import type { z } from "zod";
import {
  batchSchema,
  type GameDetail,
  type GamesPage,
  type GamesQuery,
  gameDetailSchema,
  gamesPageSchema,
  type PositionEvalDto,
  positionEvalSchema,
  problemSchema,
  type RecentPlayers,
  recentPlayersSchema,
  type Stats,
  type SyncSummaryDto,
  statsSchema,
  syncSummarySchema,
} from "../shared/api.ts";

export type GamesFilter = Omit<GamesQuery, "offset" | "limit">;

const request = async <T>(
  path: string,
  schema: z.ZodType<T>,
  method: "GET" | "POST" = "GET",
  body?: unknown,
): Promise<T> => {
  const response = await fetch(
    new URL(path, window.location.origin),
    body === undefined
      ? { method }
      : {
          method,
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        },
  );
  if (!response.ok) {
    const problem = problemSchema.safeParse(await response.json().catch(() => null));
    throw new Error(problem.success ? problem.data.type : `http-${response.status}`);
  }
  return schema.parse(await response.json());
};

const player = (username: string) => `/api/players/${encodeURIComponent(username)}`;

const queryString = (values: Record<string, string | number | undefined>) => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  return params.toString();
};

export const fetchRecentPlayers = (): Promise<RecentPlayers> =>
  request("/api/players", recentPlayersSchema);

export const fetchGames = (
  username: string,
  filter: GamesFilter,
  offset: number,
): Promise<GamesPage> =>
  request(
    `${player(username)}/games?${queryString({ ...filter, offset })}`,
    gamesPageSchema,
  );

export const fetchGame = (username: string, uuid: string): Promise<GameDetail> =>
  request(`${player(username)}/games/${encodeURIComponent(uuid)}`, gameDetailSchema);

export const analyzeGame = (
  username: string,
  uuid: string,
  deep: boolean,
): Promise<GameDetail> =>
  request(
    `${player(username)}/games/${encodeURIComponent(uuid)}/analyze${deep ? "?depth=deep" : ""}`,
    gameDetailSchema,
    "POST",
  );

export const analyzeLatest = (username: string, last: number) =>
  request(`${player(username)}/analyze?last=${last}`, batchSchema, "POST");

export const syncGames = (username: string, force: boolean): Promise<SyncSummaryDto> =>
  request(
    `${player(username)}/sync${force ? "?force=true" : ""}`,
    syncSummarySchema,
    "POST",
  );

export const fetchStats = (username: string): Promise<Stats> =>
  request(`${player(username)}/stats`, statsSchema);

export const evaluatePosition = (fen: string): Promise<PositionEvalDto> =>
  request("/api/engine/evaluate", positionEvalSchema, "POST", { fen });
