import { colorOf } from "../analysis/summary.ts";
import type { Color, GameReview, MoveReview } from "../analysis/types.ts";
import type { Game } from "../chesscom/game.ts";
import { outcome } from "../chesscom/outcome.ts";
import type { Stats } from "../shared/api.ts";
import { openingFamily } from "./opening.ts";
import { type Phase, phaseOf } from "./phase.ts";

export const TIME_TROUBLE_SECONDS = 30;
const TOP_OPENINGS = 10;
const PHASES: Phase[] = ["opening", "middlegame", "endgame"];

type Input = {
  username: string;
  games: Game[];
  reviews: ReadonlyMap<string, GameReview>;
};

type Played = {
  game: Game;
  color: Color;
  result: ReturnType<typeof outcome>;
  accuracy: number | null;
  review: GameReview | undefined;
};

type WinLoss = Omit<Stats["totals"], "analyzed">;

const round1 = (value: number) => Math.round(value * 10) / 10;

const mean = (values: number[]): number | null =>
  values.length === 0 ? null : round1(values.reduce((a, b) => a + b, 0) / values.length);

const accuracyOf = (game: Game, color: Color, review: GameReview | undefined) => {
  const source = review?.accuracy ?? game.accuracies;
  if (!source) return null;
  return color === "w" ? source.white : source.black;
};

const toPlayed = (
  game: Game,
  username: string,
  reviews: Input["reviews"],
): Played | null => {
  const color = colorOf(game, username);
  if (!color) return null;
  const review = reviews.get(game.uuid);
  const mine = color === "w" ? game.white : game.black;
  return {
    game,
    color,
    result: outcome(mine.result),
    accuracy: accuracyOf(game, color, review),
    review,
  };
};

const recordOf = (played: Played[]): WinLoss => ({
  games: played.length,
  wins: played.filter((p) => p.result === "win").length,
  draws: played.filter((p) => p.result === "draw").length,
  losses: played.filter((p) => p.result === "loss").length,
  averageAccuracy: mean(played.flatMap((p) => (p.accuracy === null ? [] : [p.accuracy]))),
});

const openingsOf = (played: Played[]): Stats["openings"] => {
  const groups = Map.groupBy(played, (p) => `${p.color}|${openingFamily(p.game.pgn)}`);
  return [...groups.values()]
    .map((group) => {
      const [first] = group;
      return {
        color: first?.color ?? "w",
        name: first ? openingFamily(first.game.pgn) : "",
        ...recordOf(group),
      };
    })
    .toSorted((a, b) => b.games - a.games || a.name.localeCompare(b.name))
    .slice(0, TOP_OPENINGS);
};

const isError = (move: MoveReview) =>
  move.classification === "mistake" || move.classification === "blunder";

const ownMoves = (played: Played[]): MoveReview[] =>
  played.flatMap((p) => p.review?.moves.filter((move) => move.color === p.color) ?? []);

const phasesOf = (moves: MoveReview[]): Stats["phases"] => {
  const tagged = moves.map((move) => ({
    move,
    phase: phaseOf(move.fenBefore, move.ply),
  }));
  return PHASES.map((phase) => {
    const inPhase = tagged.filter((entry) => entry.phase === phase).map((e) => e.move);
    const lost = inPhase.reduce((sum, move) => sum + Math.max(move.winDrop, 0), 0);
    return {
      phase,
      moves: inPhase.length,
      winPointsLost: round1(lost),
      averageLoss:
        inPhase.length === 0 ? null : Math.round((lost / inPhase.length) * 100) / 100,
      blunders: inPhase.filter((move) => move.classification === "blunder").length,
    };
  });
};

const timeTroubleOf = (moves: MoveReview[]): Stats["timeTrouble"] => {
  const clocked = moves.filter((move) => move.clockSeconds !== null);
  const low = clocked.filter(
    (move) => (move.clockSeconds ?? Infinity) < TIME_TROUBLE_SECONDS,
  );
  const normal = clocked.filter(
    (move) => (move.clockSeconds ?? 0) >= TIME_TROUBLE_SECONDS,
  );
  return {
    thresholdSeconds: TIME_TROUBLE_SECONDS,
    low: { moves: low.length, errors: low.filter(isError).length },
    normal: { moves: normal.length, errors: normal.filter(isError).length },
  };
};

export const computeStats = ({ username, games, reviews }: Input): Stats => {
  const played = games.flatMap((game) => toPlayed(game, username, reviews) ?? []);
  const analyzed = played.filter((p) => p.review !== undefined);
  const moves = ownMoves(analyzed);
  return {
    totals: { ...recordOf(played), analyzed: analyzed.length },
    openings: openingsOf(played),
    phases: phasesOf(moves),
    timeTrouble: timeTroubleOf(moves),
    ratingTrend: played
      .toSorted((a, b) => a.game.playedAt.localeCompare(b.game.playedAt))
      .map((p) => ({
        playedAt: p.game.playedAt,
        timeClass: p.game.timeClass,
        rating: (p.color === "w" ? p.game.white : p.game.black).rating,
      })),
  };
};
