import { type ParsedGame, parseGame } from "../analysis/parseGame.ts";
import { reviewGame } from "../analysis/reviewGame.ts";
import type { Color, ParsedMove } from "../analysis/types.ts";
import { err, type Result } from "../result.ts";
import type { GameDetail, PositionEvalDto } from "../shared/api.ts";

type Review = NonNullable<GameDetail["review"]>;
type Summary = GameDetail["game"];

const MAX_LENGTH = 100_000;

export const readPgn = (text: string): Result<ParsedGame, "invalid-pgn"> => {
  const pgn = text.trim();
  if (pgn === "" || text.length > MAX_LENGTH) return err("invalid-pgn");
  const parsed = parseGame(pgn);
  if (!parsed.ok) return parsed;
  const variant = parsed.value.headers.Variant;
  return variant === undefined || variant === "Standard" ? parsed : err("invalid-pgn");
};

const elo = (value: string | undefined) => {
  const rating = Number(value);
  return Number.isFinite(rating) ? rating : 0;
};

const resultFor = (result: string | undefined, color: Color): Summary["result"] => {
  const winner = result === "1-0" ? "w" : result === "0-1" ? "b" : null;
  if (winner === null) return "draw";
  return winner === color ? "win" : "loss";
};

type Accuracy = Review["accuracy"];

const NO_ACCURACY: Accuracy = { white: null, black: null };

export const pastedSummary = (
  headers: Record<string, string>,
  color: Color,
  accuracy: Accuracy = NO_ACCURACY,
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
  onProgress: (done: number, total: number) => void;
  signal: AbortSignal;
  analyzedAt: string;
};

export const reviewPasted = async (
  moves: ParsedMove[],
  { evaluate, onProgress, signal, analyzedAt }: ReviewDeps,
): Promise<Review> => {
  const first = moves[0];
  const fens = first ? [first.fenBefore, ...moves.map((move) => move.fenAfter)] : [];
  const evaluations: PositionEvalDto[] = [];
  for (const fen of fens) {
    signal.throwIfAborted();
    evaluations.push(await evaluate(fen));
    signal.throwIfAborted();
    onProgress(evaluations.length, fens.length);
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
