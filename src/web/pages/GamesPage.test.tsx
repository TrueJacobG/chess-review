import { screen, waitFor } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import { summary } from "../testing/fixtures.ts";
import { renderApp } from "../testing/render.tsx";
import { server } from "../testing/server.ts";

const listing = (games = [summary()]) =>
  http.get("*/api/games", () => HttpResponse.json({ username: "me", games }));

describe("games page", () => {
  it("lists the games with the player's view", async () => {
    server.use(
      listing([
        summary(),
        summary({ uuid: "game-2", opponent: "Other", result: "loss", color: "b" }),
      ]),
    );

    renderApp();

    expect(await screen.findByTestId("game-game-1")).toHaveTextContent("Rival (1480)");
    expect(screen.getByTestId("game-game-1")).toHaveTextContent("Win");
    expect(screen.getByTestId("game-game-2")).toHaveTextContent("Black");
    expect(screen.getByTestId("game-game-2")).toHaveTextContent("Loss");
  });

  it("explains how to get games when there are none", async () => {
    server.use(listing([]));

    renderApp();

    expect(await screen.findByTestId("empty")).toBeInTheDocument();
  });

  it("shows an error when the server cannot be reached", async () => {
    server.use(http.get("*/api/games", () => HttpResponse.error()));

    renderApp();

    expect(await screen.findByRole("alert")).toBeInTheDocument();
  });

  it("syncs and then shows the new games", async () => {
    let synced = false;
    server.use(
      http.get("*/api/games", () =>
        HttpResponse.json({ username: "me", games: synced ? [summary()] : [] }),
      ),
      http.post("*/api/sync", () => {
        synced = true;
        return HttpResponse.json({ monthsFetched: 1, gamesStored: 1, gamesSkipped: 0 });
      }),
    );
    const user = userEvent.setup();
    renderApp();
    await screen.findByTestId("empty");

    await user.click(screen.getByTestId("sync"));

    expect(await screen.findByTestId("game-game-1")).toBeInTheDocument();
    expect(screen.getByTestId("sync-done")).toBeInTheDocument();
  });

  it("explains a failed sync in plain words", async () => {
    server.use(
      listing(),
      http.post("*/api/sync", () =>
        HttpResponse.json(
          { type: "urn:chess-review:sync-not-found", title: "Sync failed", status: 404 },
          { status: 404 },
        ),
      ),
    );
    const user = userEvent.setup();
    renderApp();
    await screen.findByTestId("game-game-1");

    await user.click(screen.getByTestId("sync"));

    await waitFor(() => expect(screen.getByTestId("sync-error")).toBeInTheDocument());
    expect(screen.getByTestId("sync-error")).toHaveTextContent("does not know");
  });
});
