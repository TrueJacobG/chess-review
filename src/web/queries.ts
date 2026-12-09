import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  analyzeGame,
  fetchGame,
  fetchGames,
  fetchRecentPlayers,
  fetchStats,
  type GamesFilter,
  syncGames,
} from "./api.ts";
import { t } from "./strings.ts";

const STALE_MS = 30_000;
const SYNC_STALE_MS = 10 * 60 * 1000;
const gamesKey = (username: string) => ["games", username];

export const describeError = (error: unknown): string => {
  const known: Record<string, string> = t.errors;
  return (error instanceof Error ? known[error.message] : undefined) ?? t.genericError;
};

export const useRecentPlayers = () =>
  useQuery({ queryKey: ["players"], queryFn: fetchRecentPlayers, staleTime: STALE_MS });

export const useGames = (username: string, filter: GamesFilter) =>
  useInfiniteQuery({
    queryKey: [...gamesKey(username), filter],
    queryFn: ({ pageParam }) => fetchGames(username, filter, pageParam),
    initialPageParam: 0,
    getNextPageParam: (page) => page.nextOffset ?? undefined,
    staleTime: STALE_MS,
  });

export const useGame = (username: string, uuid: string) =>
  useQuery({
    queryKey: ["game", username, uuid],
    queryFn: () => fetchGame(username, uuid),
    staleTime: STALE_MS,
  });

export const useAnalyze = (username: string, uuid: string) => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => analyzeGame(username, uuid),
    onSuccess: (detail) => {
      client.setQueryData(["game", username, uuid], detail);
      return client.invalidateQueries({ queryKey: gamesKey(username) });
    },
  });
};

const useAfterSync = (username: string) => {
  const client = useQueryClient();
  return () =>
    Promise.all([
      client.invalidateQueries({ queryKey: gamesKey(username) }),
      client.invalidateQueries({ queryKey: ["players"] }),
    ]);
};

export const useAutoSync = (username: string) => {
  const afterSync = useAfterSync(username);
  return useQuery({
    queryKey: ["sync", username],
    queryFn: async () => {
      const summary = await syncGames(username, false);
      await afterSync();
      return summary;
    },
    staleTime: SYNC_STALE_MS,
    retry: false,
  });
};

export const useRefresh = (username: string) => {
  const client = useQueryClient();
  const afterSync = useAfterSync(username);
  return useMutation({
    mutationFn: () => syncGames(username, true),
    onSuccess: (summary) => {
      client.setQueryData(["sync", username], summary);
      return afterSync();
    },
  });
};

export const useStats = (username: string) =>
  useQuery({
    queryKey: ["stats", username],
    queryFn: () => fetchStats(username),
    staleTime: STALE_MS,
  });
