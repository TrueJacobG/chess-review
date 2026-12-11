import { screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import type { Puzzle } from "../../shared/api.ts";
import { renderApp } from "../testing/render.tsx";
import { server } from "../testing/server.ts";

const puzzle = (overrides: Partial<Puzzle> = {}): Puzzle => ({
  gameUuid: "game-1",
  ply: 5,
  fen: "r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 2 3",
  playedSan: "Qe2",
  bestUci: "f3f7",
  classification: "blunder",
  opponent: "Rival",
  ...overrides,
});

const serve = (puzzles: Puzzle[]) =>
  server.use(
    http.get("*/api/players/chesscom/me/puzzles", () => HttpResponse.json({ puzzles })),
  );

describe("puzzles page", () => {
  it("asks for a better move than the one played", async () => {
    serve([puzzle()]);

    renderApp("/p/chesscom/me/puzzles");

    expect(await screen.findByTestId("puzzle-prompt")).toHaveTextContent(
      "You played Qe2 against Rival",
    );
    expect(screen.getByTestId("puzzle-count")).toHaveTextContent("Puzzle 1 of 1");
    expect(screen.getByTestId("puzzle-game")).toHaveAttribute(
      "href",
      "/p/chesscom/me/games/game-1",
    );
  });

  it("shows the answer and moves on to the next puzzle", async () => {
    serve([
      puzzle(),
      puzzle({ gameUuid: "game-2", playedSan: "Nf3", opponent: "Other" }),
    ]);
    const user = userEvent.setup();
    renderApp("/p/chesscom/me/puzzles");

    await user.click(await screen.findByTestId("show-answer"));
    expect(screen.getByTestId("puzzle-feedback")).toHaveTextContent(
      "engine's move is shown",
    );

    await user.click(screen.getByTestId("next-puzzle"));
    expect(screen.getByTestId("puzzle-prompt")).toHaveTextContent(
      "You played Nf3 against Other",
    );
    expect(screen.queryByTestId("puzzle-feedback")).not.toBeInTheDocument();
    expect(screen.queryByTestId("next-puzzle")).not.toBeInTheDocument();

    await user.click(screen.getByTestId("show-answer"));
    expect(screen.getByTestId("puzzles-done")).toBeVisible();
  });

  it("explains where puzzles come from when there are none", async () => {
    serve([]);

    renderApp("/p/chesscom/me/puzzles");

    expect(await screen.findByTestId("no-puzzles")).toHaveTextContent(
      "analyze a few first",
    );
  });

  it("is linked from the player page", async () => {
    serve([]);
    server.use(
      http.post("*/api/players/chesscom/me/sync", () =>
        HttpResponse.json({ monthsFetched: 0, gamesStored: 0, gamesSkipped: 0 }),
      ),
      http.get("*/api/players/chesscom/me/games", () =>
        HttpResponse.json({ username: "me", games: [], total: 0, nextOffset: null }),
      ),
    );
    const user = userEvent.setup();
    renderApp("/p/chesscom/me");

    await user.click(await screen.findByTestId("puzzles-link"));

    expect(await screen.findByTestId("no-puzzles")).toBeVisible();
  });
});
