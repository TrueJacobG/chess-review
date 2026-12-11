import { z } from "zod";
import { err, ok, type Result } from "../result.ts";
import type { Game } from "./game.ts";

const side = z.object({
  username: z.string(),
  rating: z.number(),
  result: z.string(),
});

const standardGame = z.object({
  uuid: z.string(),
  url: z.string(),
  pgn: z.string(),
  time_control: z.string(),
  end_time: z.number(),
  rated: z.boolean(),
  time_class: z.string(),
  fen: z.string().optional(),
  accuracies: z.object({ white: z.number(), black: z.number() }).optional(),
  white: side,
  black: side,
});

const archive = z.object({
  games: z.array(z.looseObject({ rules: z.string() })),
});

export type Archive = { games: Game[]; skipped: number };

const toGame = (raw: z.infer<typeof standardGame>): Game => ({
  uuid: raw.uuid,
  site: "chesscom",
  url: raw.url,
  playedAt: new Date(raw.end_time * 1000).toISOString(),
  timeControl: raw.time_control,
  timeClass: raw.time_class,
  rated: raw.rated,
  white: raw.white,
  black: raw.black,
  accuracies: raw.accuracies ?? null,
  pgn: raw.pgn,
  finalFen: raw.fen ?? null,
});

export const parseArchive = (payload: unknown): Result<Archive, "invalid-response"> => {
  const envelope = archive.safeParse(payload);
  if (!envelope.success) return err("invalid-response");

  const games: Game[] = [];
  let skipped = 0;
  for (const raw of envelope.data.games) {
    if (raw.rules !== "chess") {
      skipped += 1;
      continue;
    }
    const parsed = standardGame.safeParse(raw);
    if (!parsed.success) return err("invalid-response");
    games.push(toGame(parsed.data));
  }
  return ok({ games, skipped });
};
