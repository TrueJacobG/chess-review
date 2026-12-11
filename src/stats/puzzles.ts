import { colorOf } from "../analysis/summary.ts";
import type { GameReview, MoveReview } from "../analysis/types.ts";
import type { Game } from "../chesscom/game.ts";
import type { Puzzle } from "../shared/api.ts";

type Solvable = MoveReview & {
  bestUci: string;
  classification: Puzzle["classification"];
};

const isSolvable = (move: MoveReview): move is Solvable =>
  move.bestUci !== null &&
  (move.classification === "blunder" || move.classification === "mistake");

const toPuzzle = (game: Game, opponent: string, move: Solvable): Puzzle => ({
  gameUuid: game.uuid,
  ply: move.ply,
  fen: move.fenBefore,
  playedSan: move.san,
  bestUci: move.bestUci,
  line: move.bestPv.length > 0 ? move.bestPv : [move.bestUci],
  classification: move.classification,
  opponent,
  playedAt: game.playedAt,
});

const puzzlesOf = (game: Game, review: GameReview, username: string): Puzzle[] => {
  const color = colorOf(game, username);
  if (!color) return [];
  const opponent = color === "w" ? game.black.username : game.white.username;
  return review.moves
    .filter((move) => move.color === color)
    .filter(isSolvable)
    .map((move) => toPuzzle(game, opponent, move));
};

export const puzzlesFrom = (
  games: Game[],
  reviews: Map<string, GameReview>,
  username: string,
): Puzzle[] =>
  games
    .toSorted((a, b) => b.playedAt.localeCompare(a.playedAt))
    .flatMap((game) => {
      const review = reviews.get(game.uuid);
      return review ? puzzlesOf(game, review, username) : [];
    });
