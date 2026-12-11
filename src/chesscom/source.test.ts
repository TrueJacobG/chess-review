import { describe, expect, it } from "vitest";
import { ok } from "../result.ts";
import type { ChessComClient } from "./client.ts";
import { chessComSource } from "./source.ts";

const archives = [
  "https://api.chess.com/pub/player/player/games/2024/01",
  "https://api.chess.com/pub/player/player/games/2024/02",
];

describe("chess.com source", () => {
  it("lists archive months and fetches a month by its archive url", async () => {
    const fetched: string[] = [];
    const client: ChessComClient = {
      listArchives: async () => ok(archives),
      getArchive: async (url) => {
        fetched.push(url);
        return ok({ games: [], skipped: 0 });
      },
    };
    const source = chessComSource(client);

    expect(await source.listMonths("Player")).toEqual(ok(["2024-01", "2024-02"]));
    await source.getMonth("Player", "2024-02");
    expect(fetched).toEqual(["https://api.chess.com/pub/player/player/games/2024/02"]);
  });
});
