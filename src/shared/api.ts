import { z } from "zod";
import { siteSchema } from "./player.ts";

const scoreSchema = z.object({ kind: z.enum(["cp", "mate"]), value: z.number() });

export const classificationSchema = z.enum([
  "best",
  "good",
  "inaccuracy",
  "mistake",
  "blunder",
]);

const colorSchema = z.enum(["w", "b"]);

export const moveReviewSchema = z.object({
  ply: z.number(),
  color: colorSchema,
  san: z.string(),
  uci: z.string(),
  fenBefore: z.string(),
  fenAfter: z.string(),
  clockSeconds: z.number().nullable(),
  scoreBefore: scoreSchema,
  scoreAfter: scoreSchema,
  whiteWinBefore: z.number(),
  whiteWinAfter: z.number(),
  bestUci: z.string().nullable(),
  bestPv: z.array(z.string()),
  winDrop: z.number(),
  accuracy: z.number(),
  classification: classificationSchema,
});

export const reviewDtoSchema = z.object({
  engine: z.string(),
  depth: z.number(),
  analyzedAt: z.string(),
  accuracy: z.object({ white: z.number().nullable(), black: z.number().nullable() }),
  moves: z.array(moveReviewSchema),
});

export const analysisStatusSchema = z.object({
  state: z.enum(["queued", "running", "failed"]),
  depth: z.number(),
  done: z.number(),
  total: z.number(),
  whiteWins: z.array(z.number()),
  error: z.string().nullable(),
});

export const gameSummarySchema = z.object({
  uuid: z.string(),
  url: z.string(),
  playedAt: z.string(),
  timeClass: z.string(),
  timeControl: z.string(),
  rated: z.boolean(),
  color: colorSchema,
  result: z.enum(["win", "loss", "draw"]),
  rating: z.number(),
  opponent: z.string(),
  opponentRating: z.number(),
  ratingChange: z.number().nullable(),
  opening: z.string(),
  accuracy: z.object({ mine: z.number().nullable(), theirs: z.number().nullable() }),
  analyzed: z.boolean(),
  analysis: z.enum(["queued", "running", "failed"]).nullable(),
});

export const timeClasses = ["bullet", "blitz", "rapid", "daily"] as const;

export const gamesQuerySchema = z.object({
  offset: z.coerce.number().int().min(0).default(0),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  timeClass: z.enum(timeClasses).optional(),
  result: z.enum(["win", "loss", "draw"]).optional(),
  color: colorSchema.optional(),
  analyzed: z.enum(["yes", "no"]).optional(),
  opponent: z.string().trim().max(25).optional(),
});

export const gamesPageSchema = z.object({
  username: z.string(),
  games: z.array(gameSummarySchema),
  total: z.number(),
  nextOffset: z.number().nullable(),
});

export const recentPlayersSchema = z.object({
  players: z.array(
    z.object({
      site: siteSchema,
      username: z.string(),
      games: z.number(),
      lastActiveAt: z.string(),
    }),
  ),
});

export const lineMoveSchema = moveReviewSchema.pick({
  ply: true,
  color: true,
  san: true,
  uci: true,
  fenBefore: true,
  fenAfter: true,
});

export const gameDetailSchema = z.object({
  game: gameSummarySchema,
  review: reviewDtoSchema.nullable(),
  analysis: analysisStatusSchema.nullable(),
  line: z.array(lineMoveSchema),
  depths: z.object({ quick: z.number(), deep: z.number() }),
});

export const batchSchema = z.object({ queued: z.number() });

export const evaluateRequestSchema = z.object({ fen: z.string().min(1).max(100) });

export const positionEvalSchema = z.object({
  whiteWin: z.number(),
  score: scoreSchema,
  bestUci: z.string().nullable(),
  pv: z.array(z.string()),
  depth: z.number(),
});

const UCI = /^[a-h][1-8][a-h][1-8][qrbn]?$/;

export const engineLineSchema = z.object({
  score: z.discriminatedUnion("kind", [
    z.object({
      kind: z.literal("cp"),
      value: z.number().int().min(-100_000).max(100_000),
    }),
    z.object({ kind: z.literal("mate"), value: z.number().int().min(-500).max(500) }),
  ]),
  pv: z.array(z.string().regex(UCI)).max(64),
});

export const reviewUploadSchema = z.object({
  engine: z.string().min(1).max(100),
  depth: z.number().int().min(1).max(40),
  positions: z.array(engineLineSchema.nullable()).min(1).max(1200),
});

export const puzzleSchema = z.object({
  gameUuid: z.string(),
  ply: z.number().int().positive(),
  fen: z.string(),
  playedSan: z.string(),
  bestUci: z.string(),
  classification: z.enum(["mistake", "blunder"]),
  opponent: z.string(),
});

export const puzzlesSchema = z.object({ puzzles: z.array(puzzleSchema) });

export const appConfigSchema = z.object({ mode: z.enum(["local", "hosted"]) });

const sanSchema = z.string().regex(/^[KQRBNa-hO1-8x=+#-]{2,7}$/);

export const openingsQuerySchema = z.object({
  color: colorSchema.default("w"),
  moves: z
    .string()
    .default("")
    .transform((moves) => moves.split(",").filter((move) => move !== ""))
    .pipe(z.array(sanSchema).max(40)),
});

export const openingMoveSchema = z.object({
  san: z.string(),
  games: z.number(),
  wins: z.number(),
  draws: z.number(),
  losses: z.number(),
});

export const openingNodeSchema = z.object({
  games: z.number(),
  moves: z.array(openingMoveSchema),
});

export const usageEventSchema = z.strictObject({
  name: z.enum([
    "page_view",
    "sync",
    "analyze_game",
    "analyze_latest",
    "explore",
    "paste_review",
  ]),
  page: z.enum(["home", "paste", "player", "stats", "puzzles", "openings", "review"]),
});

export const syncSummarySchema = z.object({
  monthsFetched: z.number(),
  gamesStored: z.number(),
  gamesSkipped: z.number(),
});

const nullableNumber = z.number().nullable();

const recordSchema = z.object({
  games: z.number(),
  wins: z.number(),
  draws: z.number(),
  losses: z.number(),
  averageAccuracy: nullableNumber,
});

const clockBucketSchema = z.object({ moves: z.number(), errors: z.number() });

export const statsSchema = z.object({
  totals: recordSchema.extend({ analyzed: z.number() }),
  openings: z.array(recordSchema.extend({ color: colorSchema, name: z.string() })),
  phases: z.array(
    z.object({
      phase: z.enum(["opening", "middlegame", "endgame"]),
      moves: z.number(),
      winPointsLost: z.number(),
      averageLoss: nullableNumber,
      blunders: z.number(),
    }),
  ),
  timeTrouble: z.object({
    thresholdSeconds: z.number(),
    low: clockBucketSchema,
    normal: clockBucketSchema,
  }),
  ratingTrend: z.array(
    z.object({ playedAt: z.string(), timeClass: z.string(), rating: z.number() }),
  ),
});

export const problemSchema = z.object({
  type: z.string(),
  title: z.string(),
  status: z.number(),
});

export type Classification = z.infer<typeof classificationSchema>;
export type AnalysisStatus = z.infer<typeof analysisStatusSchema>;
export type LineMove = z.infer<typeof lineMoveSchema>;
export type MoveReviewDto = z.infer<typeof moveReviewSchema>;
export type ReviewDto = z.infer<typeof reviewDtoSchema>;
export type Stats = z.infer<typeof statsSchema>;
export type GameSummary = z.infer<typeof gameSummarySchema>;
export type GamesQuery = z.infer<typeof gamesQuerySchema>;
export type GamesPage = z.infer<typeof gamesPageSchema>;
export type RecentPlayers = z.infer<typeof recentPlayersSchema>;
export type GameDetail = z.infer<typeof gameDetailSchema>;
export type SyncSummaryDto = z.infer<typeof syncSummarySchema>;
export type PositionEvalDto = z.infer<typeof positionEvalSchema>;
export type EngineLineDto = z.infer<typeof engineLineSchema>;
export type ReviewUpload = z.infer<typeof reviewUploadSchema>;
export type AppConfig = z.infer<typeof appConfigSchema>;
export type Puzzle = z.infer<typeof puzzleSchema>;
export type UsageEvent = z.infer<typeof usageEventSchema>;
export type OpeningMove = z.infer<typeof openingMoveSchema>;
export type OpeningNode = z.infer<typeof openingNodeSchema>;
