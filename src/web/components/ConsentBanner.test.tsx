import { screen, waitFor } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { afterEach, describe, expect, it } from "vitest";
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
  setMode("local");
  window.localStorage.clear();
});

describe("usage analytics", () => {
  it("asks first and sends nothing before an answer", async () => {
    const sent = collect();
    setMode("hosted");

    renderApp();

    expect(await screen.findByTestId("consent-banner")).toBeVisible();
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

    renderApp("/paste");

    expect(await screen.findByTestId("pgn-input")).toBeVisible();
    expect(screen.queryByTestId("consent-banner")).not.toBeInTheDocument();
    expect(sent).toEqual([]);
  });

  it("never asks or sends in local mode", async () => {
    const sent = collect();
    window.localStorage.setItem("chess_review_analytics", "granted");

    renderApp();

    expect(await screen.findByTestId("player-search")).toBeVisible();
    expect(screen.queryByTestId("consent-banner")).not.toBeInTheDocument();
    expect(sent).toEqual([]);
  });
});
