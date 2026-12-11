import { screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import type { OpeningNode } from "../../shared/api.ts";
import { renderApp } from "../testing/render.tsx";
import { server } from "../testing/server.ts";

const TREE: Record<string, OpeningNode> = {
  "w:": { games: 3, moves: [{ san: "e4", games: 3, wins: 2, draws: 0, losses: 1 }] },
  "w:e4": { games: 3, moves: [{ san: "c5", games: 2, wins: 1, draws: 0, losses: 1 }] },
  "b:": { games: 0, moves: [] },
  "w:e4,c5": { games: 2, moves: [] },
};

const serveTree = () => {
  const asked: string[] = [];
  server.use(
    http.get("*/api/players/chesscom/me/openings", ({ request }) => {
      const url = new URL(request.url);
      const key = `${url.searchParams.get("color")}:${url.searchParams.get("moves")}`;
      asked.push(key);
      return HttpResponse.json(TREE[key] ?? { games: 0, moves: [] });
    }),
  );
  return asked;
};

describe("openings page", () => {
  it("walks the tree move by move and back to the start", async () => {
    serveTree();
    const user = userEvent.setup();
    renderApp("/p/chesscom/me/openings");

    expect(await screen.findByTestId("opening-games")).toHaveTextContent("3 games");
    expect(screen.getByTestId("opening-move-e4")).toHaveTextContent(
      "2 won, 0 drawn, 1 lost",
    );

    await user.click(screen.getByTestId("opening-move-e4"));
    expect(await screen.findByTestId("opening-move-c5")).toBeVisible();
    expect(screen.getByTestId("opening-path")).toHaveTextContent("e4");

    await user.click(screen.getByTestId("opening-start"));
    expect(await screen.findByTestId("opening-move-e4")).toBeVisible();
  });

  it("switches to the games played with black", async () => {
    const asked = serveTree();
    const user = userEvent.setup();
    renderApp("/p/chesscom/me/openings?color=w&moves=e4");
    await screen.findByTestId("opening-move-c5");

    await user.click(screen.getByTestId("openings-b"));

    expect(await screen.findByTestId("no-openings")).toBeVisible();
    expect(asked).toContain("b:");
  });

  it("says the games end here at a leaf", async () => {
    serveTree();

    renderApp("/p/chesscom/me/openings?color=w&moves=e4,c5");

    expect(await screen.findByTestId("no-openings")).toHaveTextContent(
      "The games end here.",
    );
    expect(screen.getByTestId("opening-games")).toHaveTextContent("2 games");
  });
});
