import { screen, waitFor } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import type { GameSummary } from "../../shared/api.ts";
import { summary } from "../testing/fixtures.ts";
import { renderApp } from "../testing/render.tsx";
import { server } from "../testing/server.ts";

const route = "/p/chesscom/me";
const nothingNew = { monthsFetched: 0, gamesStored: 0, gamesSkipped: 0 };

const page = (
  games: GameSummary[],
  nextOffset: number | null = null,
  total = games.length,
) => HttpResponse.json({ username: "me", games, total, nextOffset });

const syncs = (body: object = nothingNew, status = 200) =>
  http.post("*/api/players/chesscom/me/sync", () => HttpResponse.json(body, { status }));

describe("player page", () => {
  it("sends an old link without a site to chess.com", async () => {
    server.use(
      syncs(),
      http.get("*/api/players/chesscom/me/games", () => page([summary()])),
    );

    renderApp("/p/me");

    expect(await screen.findByTestId("game-game-1")).toBeInTheDocument();
  });

  it("loads a Lichess player from the Lichess API", async () => {
    server.use(
      http.post("*/api/players/lichess/me/sync", () => HttpResponse.json(nothingNew)),
      http.get("*/api/players/lichess/me/games", () => page([summary()])),
    );

    renderApp("/p/lichess/me");

    expect(await screen.findByTestId("game-game-1")).toBeInTheDocument();
  });

  it("lists games with the player's view", async () => {
    server.use(
      syncs(),
      http.get("*/api/players/chesscom/me/games", () =>
        page([
          summary(),
          summary({ uuid: "game-2", opponent: "Other", result: "loss", color: "b" }),
        ]),
      ),
    );

    renderApp(route);

    const first = await screen.findByTestId("game-game-1");
    expect(first).toHaveTextContent("Rival(1480)");
    expect(first).toHaveTextContent("Win");
    expect(first).toHaveTextContent("1500+8");
    expect(first).toHaveTextContent("Italian Game");
    expect(first).toHaveTextContent("Rapid");
    expect(screen.getByTestId("game-game-2")).toHaveTextContent("Black");
    expect(screen.getByTestId("total")).toHaveTextContent("2 games");
    expect(screen.getByTestId("status-game-1")).toHaveTextContent("Not analyzed");
  });

  it("syncs on open and shows the new games", async () => {
    let synced = false;
    server.use(
      http.get("*/api/players/chesscom/me/games", () => page(synced ? [summary()] : [])),
      http.post("*/api/players/chesscom/me/sync", () => {
        synced = true;
        return HttpResponse.json({ ...nothingNew, gamesStored: 1 });
      }),
    );

    renderApp(route);

    expect(await screen.findByTestId("game-game-1")).toBeInTheDocument();
    expect(screen.getByTestId("sync-done")).toHaveTextContent("Saved 1 games");
  });

  it("forces a sync with the refresh button", async () => {
    const forced: boolean[] = [];
    server.use(
      http.get("*/api/players/chesscom/me/games", () => page([summary()])),
      http.post("*/api/players/chesscom/me/sync", ({ request }) => {
        forced.push(new URL(request.url).searchParams.get("force") === "true");
        return HttpResponse.json(nothingNew);
      }),
    );
    const user = userEvent.setup();
    renderApp(route);
    await screen.findByTestId("sync-done");

    await user.click(screen.getByTestId("refresh"));

    await waitFor(() => expect(forced).toEqual([false, true]));
  });

  it("explains an unknown chess.com user", async () => {
    server.use(
      http.get("*/api/players/chesscom/me/games", () => page([])),
      syncs(
        { type: "urn:chess-review:sync-not-found", title: "Sync failed", status: 404 },
        404,
      ),
    );

    renderApp(route);

    expect(await screen.findByTestId("sync-error")).toHaveTextContent("does not know");
  });

  it("loads the next page", async () => {
    server.use(
      syncs(),
      http.get("*/api/players/chesscom/me/games", ({ request }) =>
        new URL(request.url).searchParams.get("offset") === "1"
          ? page([summary({ uuid: "game-2" })], null, 2)
          : page([summary()], 1, 2),
      ),
    );
    const user = userEvent.setup();
    renderApp(route);

    await user.click(await screen.findByTestId("load-more"));

    expect(await screen.findByTestId("game-game-2")).toBeInTheDocument();
    expect(screen.queryByTestId("load-more")).not.toBeInTheDocument();
  });

  it("sends the chosen filters to the server", async () => {
    const seen: string[] = [];
    server.use(
      syncs(),
      http.get("*/api/players/chesscom/me/games", ({ request }) => {
        const params = new URL(request.url).searchParams;
        seen.push(`${params.get("timeClass")}/${params.get("opponent")}`);
        return params.get("timeClass") === "blitz" ? page([]) : page([summary()]);
      }),
    );
    const user = userEvent.setup();
    renderApp(route);
    await screen.findByTestId("game-game-1");

    await user.selectOptions(screen.getByTestId("filter-timeClass"), "blitz");
    await user.type(screen.getByTestId("filter-opponent"), "x");

    expect(await screen.findByTestId("empty-filtered")).toBeInTheDocument();
    await waitFor(() => expect(seen).toContain("blitz/x"));
  });

  it("shows an error when the games cannot be loaded", async () => {
    server.use(
      syncs(),
      http.get("*/api/players/chesscom/me/games", () => HttpResponse.error()),
    );

    renderApp(route);

    expect(await screen.findByText(/Could not load the games/)).toBeInTheDocument();
  });

  it("queues the latest games and shows their status", async () => {
    let queued = false;
    server.use(
      syncs(),
      http.get("*/api/players/chesscom/me/games", () =>
        page([summary({ analysis: queued ? "queued" : null })]),
      ),
      http.post("*/api/players/chesscom/me/analyze", ({ request }) => {
        queued = new URL(request.url).searchParams.get("last") === "10";
        return HttpResponse.json({ queued: 1 });
      }),
    );
    const user = userEvent.setup();
    renderApp(route);
    expect(await screen.findByTestId("status-game-1")).toHaveTextContent("Not analyzed");

    await user.click(screen.getByTestId("analyze-latest"));

    expect(await screen.findByTestId("batch-queued")).toHaveTextContent("Queued 1 games");
    await waitFor(() =>
      expect(screen.getByTestId("status-game-1")).toHaveTextContent("Queued"),
    );
  });

  it("links to the review of a game", async () => {
    server.use(
      syncs(),
      http.get("*/api/players/chesscom/me/games", () => page([summary()])),
    );

    renderApp(route);

    expect(await screen.findByTestId("open-game-1")).toHaveAttribute(
      "href",
      "/p/chesscom/me/games/game-1",
    );
  });
});
