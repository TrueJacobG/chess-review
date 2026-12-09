import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { analyzeGame, fetchGame, fetchGames, fetchStats, syncGames } from "./api.ts";
import { t } from "./strings.ts";

const STALE_MS = 30_000;
const gamesKey = ["games"];

export const describeError = (error: unknown): string => {
  const known: Record<string, string> = t.errors;
  return (error instanceof Error ? known[error.message] : undefined) ?? t.genericError;
};

export const useGames = () =>
  useQuery({ queryKey: gamesKey, queryFn: fetchGames, staleTime: STALE_MS });

export const useGame = (uuid: string) =>
  useQuery({
    queryKey: ["game", uuid],
    queryFn: () => fetchGame(uuid),
    staleTime: STALE_MS,
  });

export const useAnalyze = (uuid: string) => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => analyzeGame(uuid),
    onSuccess: (detail) => {
      client.setQueryData(["game", uuid], detail);
      return client.invalidateQueries({ queryKey: gamesKey });
    },
  });
};

export const useSync = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: syncGames,
    onSuccess: () => client.invalidateQueries({ queryKey: gamesKey }),
  });
};

export const useStats = () =>
  useQuery({ queryKey: ["stats"], queryFn: fetchStats, staleTime: STALE_MS });
