import type { ClientError } from "../chesscom/client.ts";
import type { Archive } from "../chesscom/parseArchive.ts";
import type { Result } from "../result.ts";

export type GameSource = {
  listMonths(username: string): Promise<Result<string[], ClientError>>;
  getMonth(username: string, month: string): Promise<Result<Archive, ClientError>>;
};
