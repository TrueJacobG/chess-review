import { annotatePgn } from "../analysis/annotatePgn.ts";
import type { GameDetail } from "../shared/api.ts";
import type { Player } from "../shared/player.ts";
import { t } from "./strings.ts";

type Game = GameDetail["game"];
type Review = NonNullable<GameDetail["review"]>;

const RESULT = {
  w: { win: "1-0", loss: "0-1", draw: "1/2-1/2" },
  b: { win: "0-1", loss: "1-0", draw: "1/2-1/2" },
} as const;

export const storedHeaders = (player: Player, game: Game): Record<string, string> => {
  const mine = game.color === "w";
  return {
    Event: `${t.siteName[player.site]} ${game.timeClass}`,
    Site: game.url,
    Date: game.playedAt.slice(0, 10).replaceAll("-", "."),
    White: mine ? player.username : game.opponent,
    Black: mine ? game.opponent : player.username,
    Result: RESULT[game.color][game.result],
    WhiteElo: String(mine ? game.rating : game.opponentRating),
    BlackElo: String(mine ? game.opponentRating : game.rating),
    TimeControl: game.timeControl,
  };
};

const safe = (value: string | undefined) => (value ?? "").replace(/[^\w.-]+/g, "_");

export const pgnFileName = (headers: Record<string, string>) =>
  `${
    [headers.White, headers.Black, headers.Date]
      .map(safe)
      .filter((part) => part !== "")
      .join("-") || "game"
  }.pgn`;

export const pgnHref = (headers: Record<string, string>, review: Review) =>
  `data:application/x-chess-pgn;charset=utf-8,${encodeURIComponent(
    annotatePgn({
      headers,
      engine: review.engine,
      depth: review.depth,
      moves: review.moves,
    }),
  )}`;
