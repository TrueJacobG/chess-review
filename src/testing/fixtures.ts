import type { MoveReview } from "../analysis/types.ts";
import type { ChessComClient, ClientError } from "../chesscom/client.ts";
import type { Game } from "../chesscom/game.ts";
import { err, ok } from "../result.ts";

export const rawGame = (overrides: Record<string, unknown> = {}) => ({
  url: "https://www.chess.com/game/live/100",
  pgn: '[Event "Live Chess"]\n[White "Player"]\n\n1. e4 e5 1-0',
  time_control: "600",
  end_time: 1_700_000_000,
  rated: true,
  uuid: "00000000-0000-0000-0000-000000000100",
  fen: "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2",
  time_class: "rapid",
  rules: "chess",
  white: {
    username: "Player",
    rating: 1500,
    result: "win",
    "@id": "https://api.chess.com/pub/player/player",
  },
  black: {
    username: "Opponent",
    rating: 1480,
    result: "resigned",
    "@id": "https://api.chess.com/pub/player/opponent",
  },
  ...overrides,
});

export const game = (overrides: Partial<Game> = {}): Game => ({
  uuid: "00000000-0000-0000-0000-000000000100",
  site: "chesscom",
  url: "https://www.chess.com/game/live/100",
  playedAt: "2023-11-14T22:13:20.000Z",
  timeControl: "600",
  timeClass: "rapid",
  rated: true,
  white: { username: "Player", rating: 1500, result: "win" },
  black: { username: "Opponent", rating: 1480, result: "resigned" },
  accuracies: null,
  pgn: '[Event "Live Chess"]\n\n1. e4 e5 1-0',
  finalFen: "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2",
  ...overrides,
});

export const archiveUrl = (username: string, month: string) =>
  `https://api.chess.com/pub/player/${username}/games/${month.replace("-", "/")}`;

const monthOf = (url: string) => url.split("/").slice(-2).join("-");

type FakeClientOptions = {
  skipped?: Record<string, number>;
  failOn?: Record<string, ClientError>;
  unknownPlayer?: boolean;
};

export const fakeClient = (
  months: Record<string, Game[]>,
  options: FakeClientOptions = {},
) => {
  const calls: string[] = [];
  const client: ChessComClient = {
    listArchives: async (username) => {
      calls.push(`list:${username}`);
      if (options.unknownPlayer) return err("not-found");
      return ok(
        Object.keys(months)
          .sort()
          .map((month) => archiveUrl(username, month)),
      );
    },
    getArchive: async (url) => {
      const month = monthOf(url);
      calls.push(`get:${month}`);
      const failure = options.failOn?.[month];
      if (failure) return err(failure);
      return ok({
        games: months[month] ?? [],
        skipped: options.skipped?.[month] ?? 0,
      });
    },
  };
  return { client, calls };
};

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

export const moveOf = (overrides: Partial<MoveReview> = {}): MoveReview => ({
  ply: 1,
  color: "w",
  san: "e4",
  uci: "e2e4",
  fenBefore: START,
  fenAfter: START,
  clockSeconds: null,
  scoreBefore: { kind: "cp", value: 0 },
  scoreAfter: { kind: "cp", value: 0 },
  whiteWinBefore: 50,
  whiteWinAfter: 50,
  bestUci: null,
  bestPv: [],
  winDrop: 0,
  accuracy: 100,
  classification: "best",
  ...overrides,
});
