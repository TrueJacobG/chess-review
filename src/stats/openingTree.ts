import type { Color } from "chess.js";
import { colorOf } from "../analysis/summary.ts";
import type { Game } from "../chesscom/game.ts";
import { outcome } from "../chesscom/outcome.ts";
import type { OpeningMove, OpeningNode } from "../shared/api.ts";

const RESULT_TOKEN = /^(1-0|0-1|1\/2-1\/2|\*)$/;

export const sanMoves = (pgn: string): string[] =>
  pgn
    .replace(/^\[.*\]\s*$/gm, "")
    .replace(/\{[^}]*\}/g, " ")
    .replace(/;[^\n]*/g, " ")
    .replace(/\([^()]*\)/g, " ")
    .split(/\s+/)
    .map((token) => token.replace(/^\d+\.+/, "").replace(/[!?]+$/, ""))
    .filter(
      (token) => token !== "" && !token.startsWith("$") && !RESULT_TOKEN.test(token),
    );

const fromStart = (pgn: string) => !/^\[SetUp "1"\]/m.test(pgn) && !/^\[FEN /m.test(pgn);

const startsWith = (moves: string[], path: string[]) =>
  path.every((san, index) => moves[index] === san);

const emptyMove = (san: string): OpeningMove => ({
  san,
  games: 0,
  wins: 0,
  draws: 0,
  losses: 0,
});

const tally = (move: OpeningMove, result: ReturnType<typeof outcome>): OpeningMove => ({
  ...move,
  games: move.games + 1,
  wins: move.wins + (result === "win" ? 1 : 0),
  draws: move.draws + (result === "draw" ? 1 : 0),
  losses: move.losses + (result === "loss" ? 1 : 0),
});

export const openingMoves = (
  games: Game[],
  username: string,
  color: Color,
  path: string[],
): OpeningNode => {
  const reached = games.flatMap((game) => {
    if (colorOf(game, username) !== color || !fromStart(game.pgn)) return [];
    const moves = sanMoves(game.pgn);
    const mine = color === "w" ? game.white : game.black;
    return startsWith(moves, path)
      ? [{ next: moves[path.length], result: outcome(mine.result) }]
      : [];
  });
  const counts = new Map<string, OpeningMove>();
  for (const { next, result } of reached) {
    if (next === undefined) continue;
    counts.set(next, tally(counts.get(next) ?? emptyMove(next), result));
  }
  return {
    games: reached.length,
    moves: [...counts.values()].toSorted(
      (a, b) => b.games - a.games || a.san.localeCompare(b.san),
    ),
  };
};
