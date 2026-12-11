import { createChessComClient, type FetchLike } from "../chesscom/client.ts";
import { chessComSource } from "../chesscom/source.ts";
import { createLichessClient } from "../lichess/client.ts";
import type { Site } from "../shared/player.ts";
import type { GameSource } from "./source.ts";

type SourceOptions = { fetch: FetchLike; userAgent: string; now: () => Date };

export const createSources = (options: SourceOptions): Record<Site, GameSource> => ({
  chesscom: chessComSource(createChessComClient(options)),
  lichess: createLichessClient(options),
});
