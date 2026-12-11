import { screen, waitFor } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import { pageOf, resetConsent } from "../analytics.ts";
import { setMode } from "../mode.ts";
import { renderApp } from "../testing/render.tsx";
import { server } from "../testing/server.ts";

const collect = () => {
  const sent: unknown[] = [];
  server.use(
    http.get("*/api/players", () => HttpResponse.json({ players: [] })),
    http.post("*/api/events", async ({ request }) => {
      sent.push(await request.json());
      return new HttpResponse(null, { status: 204 });
    }),
  );
  return sent;
};

afterEach(() => {
  vi.restoreAllMocks();
  setMode("local");
  window.localStorage.clear();
});

describe("usage analytics", () => {
  it("asks first and sends nothing before an answer", async () => {
    const sent = collect();
    setMode("hosted");

    renderApp();

    expect(await screen.findByTestId("consent-banner")).toBeVisible();
    expect(await screen.findByText("Players you open show up here.")).toBeVisible();
    expect(sent).toEqual([]);
  });

  it("counts the current page once allowed", async () => {
    const sent = collect();
    setMode("hosted");
    const user = userEvent.setup();
    renderApp("/paste");

    await user.click(await screen.findByTestId("consent-accept"));

    await waitFor(() => expect(sent).toEqual([{ name: "page_view", page: "paste" }]));
    expect(screen.queryByTestId("consent-banner")).not.toBeInTheDocument();
  });

  it("sends nothing after a no and does not ask again", async () => {
    const sent = collect();
    setMode("hosted");
    const user = userEvent.setup();
    const first = renderApp();
    await user.click(await screen.findByTestId("consent-decline"));
    first.unmount();

    renderApp();

    expect(await screen.findByText("Players you open show up here.")).toBeVisible();
    expect(screen.queryByTestId("consent-banner")).not.toBeInTheDocument();
    expect(sent).toEqual([]);
  });

  it("never asks or sends in local mode", async () => {
    const sent = collect();
    window.localStorage.setItem("chess_review_analytics", "granted");

    renderApp();

    expect(await screen.findByText("Players you open show up here.")).toBeVisible();
    expect(screen.queryByTestId("consent-banner")).not.toBeInTheDocument();
    expect(sent).toEqual([]);
  });

  it("lets a visitor take the answer back from the footer", async () => {
    const sent = collect();
    setMode("hosted");
    window.localStorage.setItem("chess_review_analytics", "granted");
    const user = userEvent.setup();
    renderApp();

    await user.click(await screen.findByTestId("footer-consent"));
    await user.click(await screen.findByTestId("consent-decline"));
    sent.splice(0);
    await user.click(screen.getByTestId("paste-link"));

    expect(await screen.findByTestId("pgn-input")).toBeVisible();
    expect(sent).toEqual([]);
  });

  it("does not count a paste that is not a game", async () => {
    const sent = collect();
    setMode("hosted");
    window.localStorage.setItem("chess_review_analytics", "granted");
    const user = userEvent.setup();
    renderApp("/paste");

    await user.type(await screen.findByTestId("pgn-input"), "not a game");
    await user.click(screen.getByTestId("pgn-analyze"));

    expect(await screen.findByRole("alert")).toBeVisible();
    expect(sent).toEqual([{ name: "page_view", page: "paste" }]);
  });

  it("hides the banner after an answer even when storage is blocked", async () => {
    setMode("hosted");
    resetConsent();
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    const user = userEvent.setup();
    renderApp();

    await user.click(await screen.findByTestId("consent-decline"));

    expect(screen.queryByTestId("consent-banner")).not.toBeInTheDocument();
  });
});

describe("pageOf", () => {
  it.each([
    ["/", "home"],
    ["/paste", "paste"],
    ["/p/chesscom/someone", "player"],
    ["/p/lichess/someone/stats", "stats"],
    ["/p/chesscom/someone/puzzles", "puzzles"],
    ["/p/chesscom/someone/games/abc", "review"],
  ])("files %s under %s", (pathname, page) => {
    expect(pageOf(pathname)).toBe(page);
  });
});
