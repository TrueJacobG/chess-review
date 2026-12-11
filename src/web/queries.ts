import {
  keepPreviousData,
  queryOptions,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type { Color } from "chess.js";
import type { GameDetail, GamesPage } from "../shared/api.ts";
import type { Player } from "../shared/player.ts";
import { track } from "./analytics.ts";
import {
  analyzeGame,
  analyzeLatest,
  evaluatePosition,
  fetchGame,
  fetchGames,
  fetchOpenings,
  fetchPuzzles,
  fetchRecentPlayers,
  fetchStats,
  type GamesFilter,
  syncGames,
} from "./api.ts";
import { t } from "./strings.ts";

const STALE_MS = 30_000;
const PROGRESS_POLL_MS = 1000;
const LIST_POLL_MS = 3000;
const SYNC_STALE_MS = 10 * 60 * 1000;
const gamesKey = (player: Player) => ["games", player];

export const describeError = (error: unknown): string => {
  const known: Record<string, string> = t.errors;
  return (error instanceof Error ? known[error.message] : undefined) ?? t.genericError;
};

export const useRecentPlayers = () =>
  useQuery({ queryKey: ["players"], queryFn: fetchRecentPlayers, staleTime: STALE_MS });

export const useGames = (player: Player, filter: GamesFilter) =>
  useInfiniteQuery({
    queryKey: [...gamesKey(player), filter],
    queryFn: ({ pageParam }) => fetchGames(player, filter, pageParam),
    initialPageParam: 0,
    getNextPageParam: (page) => page.nextOffset ?? undefined,
    staleTime: STALE_MS,
    refetchInterval: (query) =>
      query.state.data?.pages.some(hasActiveRow) ? LIST_POLL_MS : false,
  });

const hasActiveRow = (page: GamesPage) =>
  page.games.some((game) => game.analysis === "queued" || game.analysis === "running");

export const isAnalyzing = (detail: GameDetail | undefined) =>
  detail?.analysis?.state === "queued" || detail?.analysis?.state === "running";

export const useGame = (player: Player, uuid: string) =>
  useQuery({
    queryKey: ["game", player, uuid],
    queryFn: () => fetchGame(player, uuid),
    staleTime: STALE_MS,
    refetchInterval: (query) =>
      isAnalyzing(query.state.data) ? PROGRESS_POLL_MS : false,
  });

export const useAnalyze = (player: Player, uuid: string) => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (deep: boolean) => analyzeGame(player, uuid, deep),
    onMutate: () => track("analyze_game", "review"),
    onSuccess: (detail) => {
      client.setQueryData(["game", player, uuid], detail);
      return client.invalidateQueries({ queryKey: gamesKey(player) });
    },
  });
};

const useAfterSync = (player: Player) => {
  const client = useQueryClient();
  return () =>
    Promise.all([
      client.invalidateQueries({ queryKey: gamesKey(player) }),
      client.invalidateQueries({ queryKey: ["players"] }),
    ]);
};

export const useAutoSync = (player: Player) => {
  const afterSync = useAfterSync(player);
  return useQuery({
    queryKey: ["sync", player],
    queryFn: async () => {
      const summary = await syncGames(player, false);
      await afterSync();
      return summary;
    },
    staleTime: SYNC_STALE_MS,
    retry: false,
  });
};

export const useRefresh = (player: Player) => {
  const client = useQueryClient();
  const afterSync = useAfterSync(player);
  return useMutation({
    mutationFn: () => syncGames(player, true),
    onMutate: () => track("sync", "player"),
    onSuccess: (summary) => {
      client.setQueryData(["sync", player], summary);
      return afterSync();
    },
  });
};

export const useAnalyzeLatest = (player: Player) => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (last: number) => analyzeLatest(player, last),
    onMutate: () => track("analyze_latest", "player"),
    onSuccess: () => client.invalidateQueries({ queryKey: gamesKey(player) }),
  });
};

export const useOpenings = (player: Player, color: Color, moves: string[]) =>
  useQuery({
    queryKey: ["openings", player, color, moves],
    queryFn: () => fetchOpenings(player, color, moves),
    staleTime: STALE_MS,
    placeholderData: keepPreviousData,
  });

export const usePuzzles = (player: Player) =>
  useQuery({
    queryKey: ["puzzles", player],
    queryFn: () => fetchPuzzles(player),
    staleTime: STALE_MS,
  });

export const useStats = (player: Player) =>
  useQuery({
    queryKey: ["stats", player],
    queryFn: () => fetchStats(player),
    staleTime: STALE_MS,
  });

export const evaluateQuery = (fen: string) =>
  queryOptions({
    queryKey: ["evaluate", fen],
    queryFn: () => evaluatePosition(fen),
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
  });

export const usePositionEval = (fen: string | null) =>
  useQuery({
    ...evaluateQuery(fen ?? ""),
    enabled: fen !== null,
    placeholderData: keepPreviousData,
  });
