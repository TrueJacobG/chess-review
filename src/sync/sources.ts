import { createChessComClient } from "../chesscom/client.ts";
import { createLichessClient } from "../lichess/client.ts";
import type { Site } from "../shared/player.ts";
import type { FetchLike, GameSource } from "./source.ts";

type SourceOptions = { fetch: FetchLike; userAgent: string; now: () => Date };

export const createSources = (options: SourceOptions): Record<Site, GameSource> => ({
  chesscom: createChessComClient(options),
  lichess: createLichessClient(options),
});
