import { screen, waitFor } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import { evaluateRequestSchema } from "../../shared/api.ts";
import { detail, summary } from "../testing/fixtures.ts";
import { renderApp } from "../testing/render.tsx";
import { server } from "../testing/server.ts";

const gameRoute = "/p/chesscom/me/games/game-1";

const serveGame = (body = detail()) =>
  server.use(
    http.get("*/api/players/chesscom/me/games/game-1", () => HttpResponse.json(body)),
  );

describe("review page for an analyzed game", () => {
  it("shows accuracy and every move", async () => {
    serveGame();

    renderApp(gameRoute);

    expect(await screen.findByTestId("accuracy-mine")).toHaveTextContent("70.5");
    expect(screen.getByTestId("accuracy-theirs")).toHaveTextContent("88");
    expect(screen.getByTestId("move-1")).toHaveTextContent("e4");
    expect(screen.getByTestId("move-3")).toHaveTextContent("Qh5?");
  });

  it("offers the review as an annotated PGN", async () => {
    serveGame();

    renderApp(gameRoute);

    const link = await screen.findByTestId("pgn-download");
    const pgn = decodeURIComponent(link.getAttribute("href")?.split(",")[1] ?? "");
    expect(link).toHaveAttribute("download", "game-1.pgn");
    expect(pgn).toContain('[White "me"]');
    expect(pgn).toContain('[Black "Rival"]');
    expect(pgn).toContain('[Result "1-0"]');
    expect(pgn).toContain("2. Qh5 $2 {[%eval -0.60]}");
    expect(pgn).toContain("(2. Nf3 Nc6)");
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

  it("plays through the engine line and returns to the game", async () => {
    serveGame();
    const user = userEvent.setup();
    renderApp(gameRoute);
    await user.click(await screen.findByTestId("move-3"));

    await user.click(screen.getByTestId("play-line"));
    expect(screen.getByTestId("line-panel")).toHaveTextContent("instead of 2. Qh5");
    await user.keyboard("{ArrowRight}");
    expect(screen.getByTestId("line-step-1")).toHaveAttribute("aria-current", "step");
    expect(screen.getByTestId("line-step-2")).toHaveTextContent("Nc6");

    await user.keyboard("{Escape}");
    expect(screen.queryByTestId("line-panel")).not.toBeInTheDocument();
    expect(screen.getByTestId("move-3")).toHaveAttribute("aria-current", "step");
  });

  it("offers no engine line for a good move", async () => {
    serveGame();
    const user = userEvent.setup();
    renderApp(gameRoute);

    await user.click(await screen.findByTestId("move-2"));

    expect(screen.queryByTestId("play-line")).not.toBeInTheDocument();
  });

  it("counts each side's move quality", async () => {
    serveGame();

    renderApp(gameRoute);

    expect(await screen.findByTestId("count-mistake")).toHaveTextContent("Mistake10");
    expect(screen.getByTestId("count-good")).toHaveTextContent("Good01");
  });

  it("shows the evaluation of the selected position", async () => {
    serveGame();
    const user = userEvent.setup();
    renderApp(gameRoute);
    await screen.findByTestId("move-1");

    await user.keyboard("{End}");

    expect(screen.getByTestId("move-3")).toHaveAttribute("aria-current", "step");
    expect(screen.getByTestId("eval-score")).toHaveTextContent("-0.60");
    expect(screen.getByTestId("eval-bar")).toHaveAttribute("data-white-win", "32");
    await user.keyboard("{Home}");
    expect(screen.getByTestId("eval-score")).toHaveTextContent("+0.20");
  });

  it("flips the board with the button and the f key", async () => {
    serveGame();
    const user = userEvent.setup();
    renderApp(gameRoute);
    await screen.findByTestId("board");

    const before = screen.getByTestId("board").innerHTML;
    await user.click(screen.getByTestId("flip"));
    const flipped = screen.getByTestId("board").innerHTML;
    await user.keyboard("f");

    expect(flipped).not.toBe(before);
    expect(screen.getByTestId("board").innerHTML).toBe(before);
  });

  it("steps with the board buttons", async () => {
    serveGame();
    const user = userEvent.setup();
    renderApp(gameRoute);

    await user.click(await screen.findByTestId("end"));
    await user.click(screen.getByTestId("prev"));

    expect(screen.getByTestId("move-2")).toHaveAttribute("aria-current", "step");
  });

  it("jumps back to the player's previous mistake", async () => {
    serveGame();
    const user = userEvent.setup();
    renderApp(gameRoute);

    await user.click(await screen.findByTestId("prev-mistake"));

    expect(screen.getByTestId("move-3")).toHaveAttribute("aria-current", "step");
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
  const unanalyzed = detail({ game: summary(), review: null });
  const running = (done: number) =>
    detail({
      game: summary({ analysis: "running" }),
      review: null,
      analysis: {
        state: "running",
        depth: 12,
        done,
        total: 4,
        whiteWins: [52, 53, 54].slice(0, done),
        error: null,
      },
    });
  const failed = detail({
    game: summary({ analysis: "failed" }),
    review: null,
    analysis: {
      state: "failed",
      depth: 12,
      done: 0,
      total: 0,
      whiteWins: [],
      error: "urn:chess-review:engine-missing",
    },
  });

  it("starts a quick analysis on open, shows progress, then the review", async () => {
    const depths: (string | null)[] = [];
    let polls = 0;
    server.use(
      http.get("*/api/players/chesscom/me/games/game-1", () => {
        polls += 1;
        return HttpResponse.json(polls === 1 ? unanalyzed : detail());
      }),
      http.post("*/api/players/chesscom/me/games/game-1/analyze", ({ request }) => {
        depths.push(new URL(request.url).searchParams.get("depth"));
        return HttpResponse.json(running(2));
      }),
    );

    renderApp(gameRoute);

    expect(await screen.findByTestId("analysis-progress")).toHaveTextContent(
      "position 2 of 4 at depth 12",
    );
    expect(screen.getByTestId("move-3")).toHaveTextContent("Qh5");
    expect(depths).toEqual([null]);
    expect(
      await screen.findByTestId("accuracy-mine", {}, { timeout: 3000 }),
    ).toHaveTextContent("70.5");
  });

  it("steps through the moves while the analysis runs", async () => {
    server.use(
      http.get("*/api/players/chesscom/me/games/game-1", () =>
        HttpResponse.json(running(1)),
      ),
    );
    const user = userEvent.setup();
    renderApp(gameRoute);
    await screen.findByTestId("pending");

    await user.keyboard("{ArrowRight}{ArrowRight}");

    expect(screen.getByTestId("move-2")).toHaveAttribute("aria-current", "step");
  });

  it("tells the player how to fix a missing Stockfish and retries", async () => {
    let retried = false;
    server.use(
      http.get("*/api/players/chesscom/me/games/game-1", () => HttpResponse.json(failed)),
      http.post("*/api/players/chesscom/me/games/game-1/analyze", () => {
        retried = true;
        return HttpResponse.json(running(0));
      }),
    );
    const user = userEvent.setup();
    renderApp(gameRoute);

    expect(await screen.findByTestId("analyze-error")).toHaveTextContent("brew install");
    await user.click(screen.getByTestId("retry"));

    expect(await screen.findByTestId("analysis-progress")).toBeInTheDocument();
    expect(retried).toBe(true);
  });
});

describe("deeper analysis", () => {
  it("re-runs a quick review at the full depth", async () => {
    const quick = detail();
    const depths: (string | null)[] = [];
    server.use(
      http.get("*/api/players/chesscom/me/games/game-1", () =>
        HttpResponse.json({
          ...quick,
          review: quick.review && { ...quick.review, depth: 12 },
        }),
      ),
      http.post("*/api/players/chesscom/me/games/game-1/analyze", ({ request }) => {
        depths.push(new URL(request.url).searchParams.get("depth"));
        return HttpResponse.json({
          ...quick,
          analysis: {
            state: "queued",
            depth: 18,
            done: 0,
            total: 0,
            whiteWins: [],
            error: null,
          },
        });
      }),
    );
    const user = userEvent.setup();
    renderApp(gameRoute);

    await user.click(await screen.findByTestId("analyze-deeper"));

    expect(await screen.findByTestId("analysis-progress")).toHaveTextContent("Waiting");
    expect(screen.queryByTestId("analyze-deeper")).not.toBeInTheDocument();
    expect(depths).toEqual(["deep"]);
  });

  it("offers nothing deeper for a full-depth review", async () => {
    serveGame();

    renderApp(gameRoute);

    await screen.findByTestId("accuracy-mine");
    expect(screen.queryByTestId("analyze-deeper")).not.toBeInTheDocument();
  });
});

describe("review page errors", () => {
  it("shows an error for an unknown game", async () => {
    server.use(
      http.get("*/api/players/chesscom/me/games/game-1", () =>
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

describe("exploring from a mistake", () => {
  const serveEngine = (fail = false) =>
    server.use(
      http.post("*/api/engine/evaluate", async ({ request }) => {
        if (fail) {
          return HttpResponse.json(
            { type: "urn:chess-review:engine-missing", title: "x", status: 503 },
            { status: 503 },
          );
        }
        const { fen } = evaluateRequestSchema.parse(await request.json());
        const blackToMove = fen.split(" ")[1] === "b";
        return HttpResponse.json({
          whiteWin: 56,
          score: { kind: "cp", value: 30 },
          bestUci: blackToMove ? "b8c6" : "f1c4",
          pv: blackToMove ? ["b8c6"] : ["f1c4"],
          depth: 14,
        });
      }),
    );

  const clickEngineMove = async (user: ReturnType<typeof userEvent.setup>) => {
    const button = screen.getByTestId("explore-engine-move");
    await waitFor(() => expect(button).toBeEnabled());
    await user.click(button);
  };

  const startFromBetterMove = async () => {
    const user = userEvent.setup();
    renderApp(gameRoute);
    await user.click(await screen.findByTestId("move-3"));
    await user.click(screen.getByTestId("play-better"));
    return user;
  };

  it("plays the better move and waits instead of answering", async () => {
    serveGame();
    serveEngine();

    await startFromBetterMove();

    expect(await screen.findByTestId("eval-score")).toHaveTextContent("+0.30");
    expect(screen.getByTestId("explore-move-1")).toHaveTextContent("Nf3");
    expect(screen.getByTestId("explore-status")).toHaveTextContent("Black to move");
    expect(screen.getByTestId("eval-bar")).toHaveAttribute("data-white-win", "56");
    expect(screen.queryByTestId("explore-move-2")).not.toBeInTheDocument();
  });

  it("plays the engine's move for either side on request", async () => {
    serveGame();
    serveEngine();
    const user = await startFromBetterMove();

    await clickEngineMove(user);
    expect(await screen.findByTestId("explore-move-2")).toHaveTextContent("Nc6");
    expect(screen.getByTestId("explore-status")).toHaveTextContent("White to move");

    await clickEngineMove(user);
    expect(await screen.findByTestId("explore-move-3")).toHaveTextContent("Bc4");
  });

  it("undoes one move at a time", async () => {
    serveGame();
    serveEngine();
    const user = await startFromBetterMove();
    await clickEngineMove(user);
    await screen.findByTestId("explore-move-2");

    await user.click(screen.getByTestId("explore-undo"));

    expect(screen.queryByTestId("explore-move-2")).not.toBeInTheDocument();
    expect(screen.getByTestId("explore-move-1")).toHaveTextContent("Nf3");
    expect(screen.getByTestId("explore-status")).toHaveTextContent("Black to move");
  });

  it("resets, then returns to the game with Esc", async () => {
    serveGame();
    serveEngine();
    const user = await startFromBetterMove();
    await screen.findByTestId("explore-move-1");

    await user.click(screen.getByTestId("explore-reset"));
    expect(screen.queryByTestId("explore-move-1")).not.toBeInTheDocument();
    await user.keyboard("{Escape}");

    expect(screen.queryByTestId("explore-panel")).not.toBeInTheDocument();
    expect(screen.getByTestId("move-3")).toHaveAttribute("aria-current", "step");
  });

  it("explains a missing engine and offers a retry", async () => {
    serveGame();
    serveEngine(true);

    await startFromBetterMove();

    expect(await screen.findByTestId("explore-error")).toHaveTextContent("Stockfish");
    expect(screen.getByTestId("explore-retry")).toBeInTheDocument();
    expect(screen.getByTestId("explore-engine-move")).toBeDisabled();
  });

  it("offers no exploring shortcut for a good move", async () => {
    serveGame();
    const user = userEvent.setup();
    renderApp(gameRoute);

    await user.click(await screen.findByTestId("move-2"));

    expect(screen.queryByTestId("play-better")).not.toBeInTheDocument();
  });
});
