import { screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import { detail, summary } from "../testing/fixtures.ts";
import { renderApp } from "../testing/render.tsx";
import { server } from "../testing/server.ts";

const gameRoute = "/games/game-1";

const serveGame = (body = detail()) =>
  server.use(http.get("*/api/games/game-1", () => HttpResponse.json(body)));

describe("review page for an analyzed game", () => {
  it("shows accuracy and every move", async () => {
    serveGame();

    renderApp(gameRoute);

    expect(await screen.findByTestId("accuracy-mine")).toHaveTextContent("70.5");
    expect(screen.getByTestId("accuracy-theirs")).toHaveTextContent("88");
    expect(screen.getByTestId("move-1")).toHaveTextContent("e4");
    expect(screen.getByTestId("move-3")).toHaveTextContent("Qh5?");
  });

  it("explains a mistake with the better move", async () => {
    serveGame();
    const user = userEvent.setup();
    renderApp(gameRoute);

    await user.click(await screen.findByTestId("move-3"));

    expect(screen.getByTestId("badge")).toHaveTextContent("Mistake");
    expect(screen.getByTestId("win-change")).toHaveTextContent("from 54% to 32%");
    expect(screen.getByTestId("best-move")).toHaveTextContent("Best was Nf3 (+0.30)");
    expect(screen.getByTestId("best-line")).toHaveTextContent("Nf3 Nc6");
  });

  it("praises the engine's top choice and offers no alternative", async () => {
    serveGame();
    const user = userEvent.setup();
    renderApp(gameRoute);

    await user.click(await screen.findByTestId("move-1"));

    expect(screen.getByTestId("badge")).toHaveTextContent("Best");
    expect(screen.queryByTestId("toggle-best")).not.toBeInTheDocument();
  });

  it("toggles between the played and the best move", async () => {
    serveGame();
    const user = userEvent.setup();
    renderApp(gameRoute);
    await user.click(await screen.findByTestId("move-3"));

    await user.click(screen.getByTestId("toggle-best"));
    expect(screen.getByTestId("toggle-best")).toHaveTextContent("Show played move");

    await user.click(screen.getByTestId("toggle-best"));
    expect(screen.getByTestId("toggle-best")).toHaveTextContent("Show best move");
  });

  it("jumps to the player's next mistake", async () => {
    serveGame();
    const user = userEvent.setup();
    renderApp(gameRoute);

    await user.click(await screen.findByTestId("next-mistake"));

    expect(screen.getByTestId("move-3")).toHaveAttribute("aria-current", "step");
  });

  it("says so when the player made no mistakes", async () => {
    const clean = detail();
    serveGame({
      ...clean,
      review: clean.review && {
        ...clean.review,
        moves: clean.review.moves.map((m) => ({ ...m, classification: "best" })),
      },
    });

    renderApp(gameRoute);

    expect(await screen.findByTestId("no-mistakes")).toBeInTheDocument();
  });

  it("moves through the game with the arrow keys", async () => {
    serveGame();
    const user = userEvent.setup();
    renderApp(gameRoute);
    await screen.findByTestId("move-1");

    await user.keyboard("{ArrowRight}{ArrowRight}");
    expect(screen.getByTestId("move-2")).toHaveAttribute("aria-current", "step");

    await user.keyboard("{ArrowLeft}");
    expect(screen.getByTestId("move-1")).toHaveAttribute("aria-current", "step");
  });

  it("selects a move from the evaluation graph", async () => {
    serveGame();
    const user = userEvent.setup();
    renderApp(gameRoute);
    await screen.findByTestId("eval-graph");

    await user.click(screen.getByTestId("graph-ply-2"));

    expect(screen.getByTestId("move-2")).toHaveAttribute("aria-current", "step");
  });
});

describe("review page for a game that was not analyzed", () => {
  const unanalyzed = { game: summary(), review: null };

  it("analyzes on request and then shows the review", async () => {
    let analyzed = false;
    server.use(
      http.get("*/api/games/game-1", () =>
        HttpResponse.json(analyzed ? detail() : unanalyzed),
      ),
      http.post("*/api/games/game-1/analyze", () => {
        analyzed = true;
        return HttpResponse.json(detail());
      }),
      http.get("*/api/games", () => HttpResponse.json({ username: "me", games: [] })),
    );
    const user = userEvent.setup();
    renderApp(gameRoute);

    await user.click(await screen.findByTestId("analyze"));

    expect(await screen.findByTestId("move-3")).toBeInTheDocument();
  });

  it("tells the player how to fix a missing Stockfish", async () => {
    server.use(
      http.get("*/api/games/game-1", () => HttpResponse.json(unanalyzed)),
      http.post("*/api/games/game-1/analyze", () =>
        HttpResponse.json(
          {
            type: "urn:chess-review:engine-missing",
            title: "Stockfish was not found",
            status: 503,
          },
          { status: 503 },
        ),
      ),
    );
    const user = userEvent.setup();
    renderApp(gameRoute);

    await user.click(await screen.findByTestId("analyze"));

    expect(await screen.findByTestId("analyze-error")).toHaveTextContent("brew install");
  });
});

describe("review page errors", () => {
  it("shows an error for an unknown game", async () => {
    server.use(
      http.get("*/api/games/game-1", () =>
        HttpResponse.json(
          {
            type: "urn:chess-review:game-not-found",
            title: "Game not found",
            status: 404,
          },
          { status: 404 },
        ),
      ),
    );

    renderApp(gameRoute);

    expect(await screen.findByRole("alert")).toBeInTheDocument();
  });
});
