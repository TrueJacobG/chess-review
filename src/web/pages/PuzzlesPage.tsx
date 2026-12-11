import { useState } from "react";
import { Link, useParams } from "react-router";
import type { Puzzle } from "../../shared/api.ts";
import type { Player, Site } from "../../shared/player.ts";
import { type Arrow, BoardPanel } from "../components/BoardPanel.tsx";
import { Button, buttonClass, Card, Chip, Shell } from "../components/ui.tsx";
import { paths } from "../paths.ts";
import { usePuzzles } from "../queries.ts";
import { t } from "../strings.ts";

type Attempt = "solving" | "wrong" | "solved" | "shown";

const BEST_ARROW = "rgba(22, 163, 74, 0.85)";

const sideOf = (fen: string) => (fen.split(" ")[1] === "b" ? "b" : "w");

const arrowOf = (uci: string): Arrow => ({
  startSquare: uci.slice(0, 2),
  endSquare: uci.slice(2, 4),
  color: BEST_ARROW,
});

const isBest = (puzzle: Puzzle, uci: string) =>
  uci.slice(0, 4) === puzzle.bestUci.slice(0, 4);

const FEEDBACK: Record<Attempt, string | null> = {
  solving: null,
  wrong: t.puzzleWrong,
  solved: t.puzzleSolved,
  shown: t.puzzleAnswer,
};

type BoardProps = { player: Player; puzzle: Puzzle; last: boolean; onNext: () => void };

const PuzzleBoard = ({ player, puzzle, last, onNext }: BoardProps) => {
  const [attempt, setAttempt] = useState<Attempt>("solving");
  const side = sideOf(puzzle.fen);
  const done = attempt === "solved" || attempt === "shown";
  const play = (uci: string) => {
    setAttempt(isBest(puzzle, uci) ? "solved" : "wrong");
    return false;
  };

  return (
    <div className="flex flex-col gap-6 lg:flex-row">
      <BoardPanel
        fen={puzzle.fen}
        arrows={done ? [arrowOf(puzzle.bestUci)] : []}
        orientation={side === "w" ? "white" : "black"}
        whiteWin={null}
        scoreText={null}
        movable={done ? null : side}
        onMove={play}
      />
      <Card className="h-fit flex-1 space-y-3">
        <Chip tone={puzzle.classification}>
          {t.classification[puzzle.classification]}
        </Chip>
        <p data-testid="puzzle-prompt">
          {t.puzzlePrompt(puzzle.playedSan, puzzle.opponent)}
        </p>
        {FEEDBACK[attempt] && (
          <p data-testid="puzzle-feedback" role="status" className="text-sm text-muted">
            {FEEDBACK[attempt]}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {!done && (
            <Button data-testid="show-answer" onClick={() => setAttempt("shown")}>
              {t.showAnswer}
            </Button>
          )}
          {!last && (
            <Button
              variant={done ? "primary" : "default"}
              data-testid="next-puzzle"
              onClick={onNext}
            >
              {t.nextPuzzle}
            </Button>
          )}
          <Link
            to={paths.game(player, puzzle.gameUuid)}
            className={buttonClass("ghost")}
            data-testid="puzzle-game"
          >
            {t.openGame}
          </Link>
        </div>
      </Card>
    </div>
  );
};

const PuzzlesPageFor = ({ player }: { player: Player }) => {
  const query = usePuzzles(player);
  const [index, setIndex] = useState(0);
  const puzzles = query.data ?? [];
  const puzzle = puzzles[index];

  return (
    <Shell
      crumbs={[
        { label: player.username, to: paths.player(player) },
        { label: t.puzzlesLink },
      ]}
    >
      <h1 className="text-2xl font-semibold tracking-tight">
        {t.puzzlesTitle(player.username)}
      </h1>
      <p className="mt-1 mb-6 text-muted">{t.puzzlesIntro}</p>
      {query.isPending && (
        <p className="text-muted" data-testid="loading">
          {t.loading}
        </p>
      )}
      {query.isError && (
        <p role="alert" className="text-loss">
          {t.loadFailed}
        </p>
      )}
      {query.isSuccess && !puzzle && (
        <p
          className="rounded-xl border border-dashed border-line p-8 text-center text-sm text-muted"
          data-testid="no-puzzles"
        >
          {t.noPuzzles}
        </p>
      )}
      {puzzle && (
        <>
          <p className="mb-3 text-sm text-muted" data-testid="puzzle-count">
            {t.puzzleCount(index + 1, puzzles.length)}
          </p>
          <PuzzleBoard
            key={`${puzzle.gameUuid}-${puzzle.ply}`}
            player={player}
            puzzle={puzzle}
            last={index === puzzles.length - 1}
            onNext={() => setIndex(index + 1)}
          />
        </>
      )}
    </Shell>
  );
};

export const PuzzlesPage = ({ site }: { site: Site }) => {
  const { username } = useParams();
  return username ? (
    <PuzzlesPageFor key={`${site}/${username}`} player={{ site, username }} />
  ) : null;
};
