import { screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import { setMode } from "../mode.ts";
import { renderApp } from "../testing/render.tsx";
import { server } from "../testing/server.ts";

const recents = (usernames: string[]) =>
  http.get("*/api/players", () =>
    HttpResponse.json({
      players: usernames.map((username) => ({
        site: "chesscom",
        username,
        games: 3,
        lastActiveAt: "2026-12-01T00:00:00.000Z",
      })),
    }),
  );

const playerPage = () =>
  server.use(
    http.get("*/api/players/:site/:username/games", ({ params }) =>
      HttpResponse.json({
        username: String(params.username),
        games: [],
        total: 0,
        nextOffset: null,
      }),
    ),
    http.post("*/api/players/:site/:username/sync", () =>
      HttpResponse.json({ monthsFetched: 0, gamesStored: 0, gamesSkipped: 0 }),
    ),
  );

describe("home page", () => {
  it("lists recent players and opens one", async () => {
    server.use(recents(["Player", "Rival"]));
    playerPage();
    const user = userEvent.setup();
    renderApp();

    await user.click(await screen.findByTestId("recent-chesscom-Rival"));

    expect(await screen.findByRole("heading", { name: "Rival" })).toBeVisible();
  });

  it("keeps password managers away from the player search box", async () => {
    server.use(recents([]));
    renderApp();

    const box = await screen.findByTestId("player-search");

    expect(box).toHaveAttribute("type", "search");
    expect(box).toHaveAttribute("autocomplete", "off");
    expect(box).toHaveAttribute("autocapitalize", "none");
    expect(box).toHaveAttribute("autocorrect", "off");
  });

  it("filters recent players while typing", async () => {
    server.use(recents(["Player", "Rival"]));
    const user = userEvent.setup();
    renderApp();
    await screen.findByTestId("recent-chesscom-Player");

    await user.type(screen.getByTestId("player-search"), "riv");

    expect(screen.queryByTestId("recent-chesscom-Player")).not.toBeInTheDocument();
    expect(screen.getByTestId("recent-chesscom-Rival")).toBeInTheDocument();
  });

  it("opens any username from a profile link", async () => {
    server.use(recents([]));
    playerPage();
    const user = userEvent.setup();
    renderApp();

    await user.type(
      screen.getByTestId("player-search"),
      "https://www.chess.com/member/Someone{Enter}",
    );

    expect(await screen.findByRole("heading", { name: "someone" })).toBeVisible();
  });

  it("opens a Lichess player when Lichess is picked", async () => {
    server.use(recents([]));
    playerPage();
    const user = userEvent.setup();
    renderApp();

    await user.click(screen.getByTestId("site-lichess"));
    await user.type(screen.getByTestId("player-search"), "Someone{Enter}");

    expect(await screen.findByTestId("empty")).toHaveTextContent("Lichess");
  });

  it("opens a Lichess profile link whichever site is picked", async () => {
    server.use(recents([]));
    playerPage();
    const user = userEvent.setup();
    renderApp();

    await user.type(
      screen.getByTestId("player-search"),
      "https://lichess.org/@/Someone{Enter}",
    );

    expect(await screen.findByTestId("empty")).toHaveTextContent("Lichess");
  });

  it("rejects an invalid username", async () => {
    server.use(recents([]));
    const user = userEvent.setup();
    renderApp();

    await user.type(screen.getByTestId("player-search"), "a b{Enter}");

    expect(screen.getByTestId("invalid-username")).toBeInTheDocument();
  });

  it("explains the empty recent list", async () => {
    server.use(recents([]));

    renderApp();

    expect(await screen.findByTestId("no-recent")).toBeInTheDocument();
  });

  it("explains what a review gives you", async () => {
    server.use(recents([]));
    renderApp();

    expect(await screen.findAllByTestId("home-feature")).toHaveLength(3);
  });

  it("says where the engine runs and links the source", async () => {
    server.use(recents([]));
    setMode("hosted");
    renderApp();

    expect(await screen.findByTestId("footer-engine")).toHaveTextContent(
      "Stockfish runs in your browser",
    );
    expect(screen.getByTestId("footer-source")).toHaveAttribute(
      "href",
      "https://github.com/TrueJacobG/chess-review",
    );
    setMode("local");
  });

  it("shows the logo in the top bar", async () => {
    server.use(recents([]));
    renderApp();

    expect(await screen.findByTestId("logo")).toHaveAttribute("src", "/favicon.svg");
  });
});
