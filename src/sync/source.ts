import type { Archive } from "../chesscom/parseArchive.ts";
import type { Result } from "../result.ts";

export type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

export type ClientError =
  | "not-found"
  | "rate-limited"
  | "http-error"
  | "network"
  | "invalid-response";

export type Month = Archive & { complete: boolean };

export type GameSource = {
  listMonths(username: string): Promise<Result<string[], ClientError>>;
  getMonth(username: string, month: string): Promise<Result<Month, ClientError>>;
};

export const monthStart = (month: string, offset = 0) => {
  const [year = 0, monthNumber = 1] = month.split("-").map(Number);
  return Date.UTC(year, monthNumber - 1 + offset, 1);
};
