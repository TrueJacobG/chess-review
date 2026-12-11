import type { Color } from "chess.js";
import { colorOf } from "../analysis/summary.ts";
import type { Game } from "../chesscom/game.ts";
import { type Outcome, outcome } from "../chesscom/outcome.ts";
import type { OpeningMove, OpeningNode } from "../shared/api.ts";

const RESULT_TOKEN = /^(1-0|0-1|1\/2-1\/2|\*)$/;
const VARIATION = /\([^()]*\)/g;

const withoutVariations = (text: string): string => {
  const stripped = text.replace(VARIATION, " ");
  return stripped === text ? text : withoutVariations(stripped);
};

const castling = (token: string) => token.replaceAll("0", "O");

export const sanMoves = (pgn: string): string[] =>
  withoutVariations(
    pgn
      .replace(/^\[.*\]\s*$/gm, "")
      .replace(/\{[^}]*\}/g, " ")
      .replace(/;[^\n]*/g, " "),
  )
    .split(/\s+/)
    .map((token) => token.replace(/^\d+\.+/, "").replace(/[!?]+$/, ""))
    .filter(
      (token) =>
        token !== "" &&
        token !== "e.p." &&
        !token.startsWith("$") &&
        !RESULT_TOKEN.test(token),
    )
    .map((token) => (token.startsWith("0-0") ? castling(token) : token));

const fromStart = (pgn: string) => !/^\[SetUp "1"\]/m.test(pgn) && !/^\[FEN /m.test(pgn);

const startsWith = (moves: string[], path: string[]) =>
  path.every((san, index) => moves[index] === san);

const countOf = (san: string, results: Outcome[]): OpeningMove => ({
  san,
  games: results.length,
  wins: results.filter((result) => result === "win").length,
  draws: results.filter((result) => result === "draw").length,
  losses: results.filter((result) => result === "loss").length,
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
      ? [{ move: moves[path.length], result: outcome(mine.result) }]
      : [];
  });
  const next = reached.flatMap(({ move, result }) =>
    move === undefined ? [] : [{ move, result }],
  );
  const counts = [...Map.groupBy(next, ({ move }) => move)].map(([san, rows]) =>
    countOf(
      san,
      rows.map(({ result }) => result),
    ),
  );
  return {
    games: reached.length,
    moves: counts.toSorted((a, b) => b.games - a.games || a.san.localeCompare(b.san)),
  };
};
