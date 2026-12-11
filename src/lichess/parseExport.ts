import { z } from "zod";
import type { Game, Side } from "../chesscom/game.ts";
import { err, ok, type Result } from "../result.ts";
import type { Month } from "../sync/source.ts";

const player = z.object({
  user: z.object({ name: z.string() }).optional(),
  aiLevel: z.number().optional(),
  rating: z.number().optional(),
  analysis: z.object({ accuracy: z.number() }).optional(),
});

const exportedGame = z.object({
  id: z.string(),
  rated: z.boolean(),
  variant: z.string(),
  speed: z.string(),
  lastMoveAt: z.number(),
  status: z.string(),
  winner: z.enum(["white", "black"]).optional(),
  players: z.object({ white: player, black: player }),
  clock: z.object({ initial: z.number(), increment: z.number() }).optional(),
  daysPerTurn: z.number().optional(),
  lastFen: z.string().optional(),
  pgn: z.string(),
});

type Exported = z.infer<typeof exportedGame>;
type Player = z.infer<typeof player>;

const NOT_PLAYED = new Set(["aborted", "noStart", "unknownFinish"]);
const ONGOING = new Set(["created", "started"]);
const TIME_CLASS: Record<string, string> = {
  ultraBullet: "bullet",
  bullet: "bullet",
  blitz: "blitz",
  rapid: "rapid",
  classical: "rapid",
  correspondence: "daily",
};
const DAY_SECONDS = 86_400;

const nameOf = ({ user, aiLevel }: Player) => {
  if (user) return user.name;
  return aiLevel === undefined ? "Anonymous" : `Stockfish level ${aiLevel}`;
};

const resultOf = (game: Exported, color: "white" | "black") => {
  if (game.winner === color) return "win";
  if (game.winner === undefined)
    return game.status === "stalemate" ? "stalemate" : "agreed";
  return game.status;
};

const side = (game: Exported, color: "white" | "black"): Side => ({
  username: nameOf(game.players[color]),
  rating: game.players[color].rating ?? 0,
  result: resultOf(game, color),
});

const timeControlOf = ({ clock, daysPerTurn }: Exported) => {
  if (clock) return `${clock.initial}+${clock.increment}`;
  return daysPerTurn === undefined ? "-" : `1/${daysPerTurn * DAY_SECONDS}`;
};

const accuraciesOf = ({ players }: Exported) => {
  const white = players.white.analysis?.accuracy;
  const black = players.black.analysis?.accuracy;
  return white === undefined || black === undefined ? null : { white, black };
};

const toGame = (game: Exported): Game => ({
  uuid: game.id,
  site: "lichess",
  url: `https://lichess.org/${game.id}`,
  playedAt: new Date(game.lastMoveAt).toISOString(),
  timeControl: timeControlOf(game),
  timeClass: TIME_CLASS[game.speed] ?? "rapid",
  rated: game.rated,
  white: side(game, "white"),
  black: side(game, "black"),
  accuracies: accuraciesOf(game),
  pgn: game.pgn,
  finalFen: game.lastFen ?? null,
});

const isOngoing = (game: Exported) => ONGOING.has(game.status);

const isReviewable = (game: Exported) =>
  game.variant === "standard" && !NOT_PLAYED.has(game.status);

const parseLine = (line: string): Exported | null => {
  try {
    const parsed = exportedGame.safeParse(JSON.parse(line));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
};

export const parseExport = (body: string): Result<Month, "invalid-response"> => {
  const lines = body.split("\n").filter((line) => line.trim() !== "");
  const exported = lines.map(parseLine);
  const valid = exported.filter((game) => game !== null);
  if (valid.length !== exported.length) return err("invalid-response");
  const finished = valid.filter((game) => !isOngoing(game));
  const games = finished.filter(isReviewable).map(toGame);
  return ok({
    games,
    skipped: finished.length - games.length,
    complete: finished.length === valid.length,
  });
};
