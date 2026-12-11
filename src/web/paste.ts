import { type ParsedGame, parseGame } from "../analysis/parseGame.ts";
import { reviewGame } from "../analysis/reviewGame.ts";
import type { Color, ParsedMove } from "../analysis/types.ts";
import { err, type Result } from "../result.ts";
import type { GameDetail, PositionEvalDto } from "../shared/api.ts";
import { fensOf } from "./hostedApi.ts";

type Review = NonNullable<GameDetail["review"]>;
type Summary = GameDetail["game"];

const MAX_LENGTH = 100_000;
const STANDARD = new Set([undefined, "Standard", "From Position"]);

export type PasteError = "invalid-pgn" | "unsupported-variant";

export const readPgn = (text: string): Result<ParsedGame, PasteError> => {
  const pgn = text.trim();
  if (pgn === "" || text.length > MAX_LENGTH) return err("invalid-pgn");
  const variant = /\[Variant "([^"]*)"\]/.exec(pgn)?.[1];
  if (!STANDARD.has(variant)) return err("unsupported-variant");
  return parseGame(pgn);
};

const elo = (value: string | undefined) => {
  const rating = Number(value);
  return Number.isFinite(rating) ? rating : 0;
};

const resultFor = (result: string | undefined, color: Color): Summary["result"] => {
  if (result === "1-0") return color === "w" ? "win" : "loss";
  if (result === "0-1") return color === "b" ? "win" : "loss";
  return "draw";
};

export const pastedSummary = (
  headers: Record<string, string>,
  color: Color,
  accuracy: Review["accuracy"],
): Summary => {
  const mine = color === "w" ? "White" : "Black";
  const theirs = color === "w" ? "Black" : "White";
  return {
    uuid: "pasted",
    url: "",
    playedAt: headers.Date ?? "",
    timeClass: "",
    timeControl: headers.TimeControl ?? "",
    rated: false,
    color,
    result: resultFor(headers.Result, color),
    rating: elo(headers[`${mine}Elo`]),
    opponent: headers[theirs] ?? theirs,
    opponentRating: elo(headers[`${theirs}Elo`]),
    ratingChange: null,
    opening: headers.Opening ?? "",
    accuracy:
      color === "w"
        ? { mine: accuracy.white, theirs: accuracy.black }
        : { mine: accuracy.black, theirs: accuracy.white },
    analyzed: true,
    analysis: null,
  };
};

type ReviewDeps = {
  evaluate: (fen: string) => Promise<PositionEvalDto>;
  onProgress: (done: number, total: number, depth: number) => void;
  signal: AbortSignal;
  analyzedAt: string;
};

export const reviewPasted = async (
  moves: ParsedMove[],
  { evaluate, onProgress, signal, analyzedAt }: ReviewDeps,
): Promise<Review> => {
  const fens = fensOf(moves);
  const evaluations: PositionEvalDto[] = [];
  for (const fen of fens) {
    signal.throwIfAborted();
    const evaluation = await evaluate(fen);
    signal.throwIfAborted();
    evaluations.push(evaluation);
    onProgress(evaluations.length, fens.length, evaluation.depth);
  }
  const { moves: reviewed, accuracy } = reviewGame(moves, evaluations);
  return {
    engine: "Stockfish",
    depth: evaluations[0]?.depth ?? 0,
    analyzedAt,
    accuracy,
    moves: reviewed,
  };
};
