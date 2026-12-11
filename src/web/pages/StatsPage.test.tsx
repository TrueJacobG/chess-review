import { screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import { stats, summary } from "../testing/fixtures.ts";
import { renderApp } from "../testing/render.tsx";
import { server } from "../testing/server.ts";

const serveStats = (body = stats()) =>
  server.use(http.get("*/api/players/chesscom/me/stats", () => HttpResponse.json(body)));

describe("stats page", () => {
  it("shows openings, phases and the time trouble comparison", async () => {
    serveStats();

    renderApp("/p/chesscom/me/stats");

    expect(await screen.findByTestId("totals")).toHaveTextContent("10 games, 4 analyzed");
    expect(screen.getByTestId("openings")).toHaveTextContent("French Defense");
    expect(screen.getByTestId("phase-opening")).toHaveTextContent("2.25");
    expect(screen.getByTestId("phase-endgame")).toHaveTextContent("-");
    expect(screen.getByTestId("time-trouble")).toHaveTextContent("under 30 seconds");
    expect(screen.getByTestId("time-trouble")).toHaveTextContent(
      "20% of moves, otherwise on 2%",
    );
    expect(screen.getByTestId("rating-trend")).toBeInTheDocument();
  });

  it("asks for analysis before move-level stats exist", async () => {
    const base = stats();
    serveStats({ ...base, totals: { ...base.totals, analyzed: 0 } });

    renderApp("/p/chesscom/me/stats");

    expect(await screen.findByTestId("need-analysis")).toBeInTheDocument();
    expect(screen.queryByTestId("phases")).not.toBeInTheDocument();
  });

  it("says when no clock data is available", async () => {
    serveStats({
      ...stats(),
      timeTrouble: {
        thresholdSeconds: 30,
        low: { moves: 0, errors: 0 },
        normal: { moves: 0, errors: 0 },
      },
    });

    renderApp("/p/chesscom/me/stats");

    expect(await screen.findByTestId("time-trouble")).toHaveTextContent("No clock data");
  });

  it("shows an error when stats cannot be loaded", async () => {
    server.use(http.get("*/api/players/chesscom/me/stats", () => HttpResponse.error()));

    renderApp("/p/chesscom/me/stats");

    expect(await screen.findByRole("alert")).toBeInTheDocument();
  });

  it("is reachable from the games list", async () => {
    server.use(
      http.get("*/api/players/chesscom/me/games", () =>
        HttpResponse.json({
          username: "me",
          games: [summary()],
          total: 1,
          nextOffset: null,
        }),
      ),
      http.post("*/api/players/chesscom/me/sync", () =>
        HttpResponse.json({ monthsFetched: 0, gamesStored: 0, gamesSkipped: 0 }),
      ),
    );
    serveStats();
    const user = userEvent.setup();
    renderApp("/p/chesscom/me");

    await user.click(await screen.findByTestId("stats-link"));

    expect(await screen.findByTestId("totals")).toBeInTheDocument();
  });
});
