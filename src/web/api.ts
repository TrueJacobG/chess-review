import type { Color } from "chess.js";
import type { z } from "zod";
import {
  batchSchema,
  type GameDetail,
  type GamesPage,
  type GamesQuery,
  gameDetailSchema,
  gamesPageSchema,
  type OpeningNode,
  openingNodeSchema,
  type PositionEvalDto,
  type Puzzle,
  positionEvalSchema,
  problemSchema,
  puzzlesSchema,
  type RecentPlayers,
  recentPlayersSchema,
  type Stats,
  type SyncSummaryDto,
  statsSchema,
  syncSummarySchema,
} from "../shared/api.ts";
import type { Player } from "../shared/player.ts";
import { createBrowserEngine } from "./engine/browserEngine.ts";
import { createHostedApi, type HostedApi } from "./hostedApi.ts";
import { isHosted } from "./mode.ts";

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

const playerPath = ({ site, username }: Player) =>
  `/api/players/${site}/${encodeURIComponent(username)}`;

const queryString = (values: Record<string, string | number | undefined>) => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  return params.toString();
};

export const fetchRecentPlayers = (): Promise<RecentPlayers> =>
  request("/api/players", recentPlayersSchema);

const httpGames = (
  player: Player,
  query: GamesFilter & { offset?: number; limit?: number },
): Promise<GamesPage> =>
  request(`${playerPath(player)}/games?${queryString(query)}`, gamesPageSchema);

const gamePath = (player: Player, uuid: string) =>
  `${playerPath(player)}/games/${encodeURIComponent(uuid)}`;

const httpGame = (player: Player, uuid: string): Promise<GameDetail> =>
  request(gamePath(player, uuid), gameDetailSchema);

let hostedApi: HostedApi | null = null;
const hosted = () => {
  hostedApi ??= createHostedApi({
    engine: createBrowserEngine(),
    http: {
      fetchGame: httpGame,
      fetchUnanalyzed: (player, limit) => httpGames(player, { analyzed: "no", limit }),
      uploadReview: (player, uuid, upload) =>
        request(`${gamePath(player, uuid)}/review`, gameDetailSchema, "POST", upload),
    },
  });
  return hostedApi;
};

export const fetchGames = async (
  player: Player,
  filter: GamesFilter,
  offset: number,
): Promise<GamesPage> => {
  const page = await httpGames(player, { ...filter, offset });
  return isHosted() ? hosted().withJobs(page) : page;
};

export const fetchGame = (player: Player, uuid: string): Promise<GameDetail> =>
  isHosted() ? hosted().fetchGame(player, uuid) : httpGame(player, uuid);

export const analyzeGame = (
  player: Player,
  uuid: string,
  deep: boolean,
): Promise<GameDetail> =>
  isHosted()
    ? hosted().analyzeGame(player, uuid, deep)
    : request(
        `${gamePath(player, uuid)}/analyze${deep ? "?depth=deep" : ""}`,
        gameDetailSchema,
        "POST",
      );

export const analyzeLatest = (player: Player, last: number) =>
  isHosted()
    ? hosted().analyzeLatest(player, last)
    : request(`${playerPath(player)}/analyze?last=${last}`, batchSchema, "POST");

export const syncGames = (player: Player, force: boolean): Promise<SyncSummaryDto> =>
  request(
    `${playerPath(player)}/sync${force ? "?force=true" : ""}`,
    syncSummarySchema,
    "POST",
  );

export const fetchStats = (player: Player): Promise<Stats> =>
  request(`${playerPath(player)}/stats`, statsSchema);

export const fetchOpenings = (
  player: Player,
  color: Color,
  moves: string[],
): Promise<OpeningNode> =>
  request(
    `${playerPath(player)}/openings?color=${color}&moves=${encodeURIComponent(moves.join(","))}`,
    openingNodeSchema,
  );

export const fetchPuzzles = (player: Player): Promise<Puzzle[]> =>
  request(`${playerPath(player)}/puzzles`, puzzlesSchema).then(({ puzzles }) => puzzles);

export const evaluatePosition = (fen: string): Promise<PositionEvalDto> =>
  isHosted()
    ? hosted().evaluatePosition(fen)
    : request("/api/engine/evaluate", positionEvalSchema, "POST", { fen });
