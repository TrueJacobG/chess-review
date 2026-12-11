import { screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import { evaluateRequestSchema } from "../../shared/api.ts";
import { renderApp } from "../testing/render.tsx";
import { server } from "../testing/server.ts";

const PGN =
  '[White "Player"]\n[Black "Opponent"]\n[Result "0-1"]\n\n1. f3 e5 2. g4 Qh4# 0-1';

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
      return HttpResponse.json({
        whiteWin: 50,
        score: { kind: "cp", value: 0 },
        bestUci: fen.split(" ")[1] === "b" ? "e7e5" : "e2e4",
        pv: [],
        depth: 14,
      });
    }),
  );

const paste = async (text: string) => {
  const user = userEvent.setup();
  renderApp("/paste");
  await user.click(screen.getByTestId("pgn-input"));
  await user.paste(text);
  await user.click(screen.getByTestId("pgn-analyze"));
  return user;
};

describe("paste page", () => {
  it("is reachable from the home page", async () => {
    server.use(http.get("*/api/players", () => HttpResponse.json({ players: [] })));
    const user = userEvent.setup();
    renderApp();

    await user.click(screen.getByTestId("paste-link"));

    expect(screen.getByTestId("pgn-input")).toBeVisible();
  });

  it("reviews a pasted game", async () => {
    serveEngine();

    await paste(PGN);

    expect(await screen.findByTestId("move-4")).toHaveTextContent("Qh4#");
    expect(screen.getByTestId("paste-title")).toHaveTextContent("Player vs Opponent");
    expect(screen.getByTestId("count-best")).toBeInTheDocument();
    const pgn = decodeURIComponent(
      screen.getByTestId("pgn-download").getAttribute("href")?.split(",")[1] ?? "",
    );
    expect(pgn).toContain('[White "Player"]');
    expect(pgn).toContain("2... Qh4#");
  });

  it("switches the side without analyzing again", async () => {
    serveEngine();
    const user = await paste(PGN);
    await screen.findByTestId("move-4");

    await user.click(screen.getByTestId("side-b"));

    expect(screen.getByTestId("side-b")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("move-4")).toBeInTheDocument();
  });

  it("explains a paste that is not a game", async () => {
    await paste("not a game");

    expect(await screen.findByTestId("paste-error")).toHaveTextContent(
      "could not be read",
    );
  });

  it("explains that variants are not supported", async () => {
    await paste(`[Variant "Chess960"]\n${PGN}`);

    expect(await screen.findByTestId("paste-error")).toHaveTextContent("standard chess");
  });

  it("explains a missing engine", async () => {
    serveEngine(true);

    await paste(PGN);

    expect(await screen.findByTestId("paste-error")).toHaveTextContent("Stockfish");
  });
});
