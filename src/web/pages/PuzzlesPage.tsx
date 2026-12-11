import { useState } from "react";
import { Link, useParams } from "react-router";
import type { Puzzle } from "../../shared/api.ts";
import type { Player, Site } from "../../shared/player.ts";
import { sideToMove } from "../chess.ts";
import { ARROW, arrowOf, BoardPanel } from "../components/BoardPanel.tsx";
import { Button, buttonClass, Card, Chip, Shell } from "../components/ui.tsx";
import { paths } from "../paths.ts";
import { judgeMove } from "../puzzle.ts";
import { usePuzzles } from "../queries.ts";
import { t } from "../strings.ts";

type Attempt = "solving" | "wrong" | "solved" | "shown";

const FEEDBACK: Partial<Record<Attempt, string>> = {
  wrong: t.puzzleWrong,
  solved: t.puzzleSolved,
  shown: t.puzzleAnswer,
};

const idOf = (puzzle: Puzzle) => `${puzzle.gameUuid}-${puzzle.ply}`;

type BoardProps = { player: Player; puzzle: Puzzle; onNext: (() => void) | null };

const PuzzleBoard = ({ player, puzzle, onNext }: BoardProps) => {
  const [attempt, setAttempt] = useState<Attempt>("solving");
  const side = sideToMove(puzzle.fen) ?? "w";
  const done = attempt === "solved" || attempt === "shown";
  const play = (uci: string) => {
    const verdict = judgeMove(puzzle.fen, uci, puzzle.bestUci);
    if (verdict !== "illegal") setAttempt(verdict === "best" ? "solved" : "wrong");
    return false;
  };

  return (
    <div className="flex flex-col gap-6 lg:flex-row">
      <BoardPanel
        fen={puzzle.fen}
        arrows={done ? [arrowOf(puzzle.bestUci, ARROW.best)] : []}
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
        {done && !onNext && (
          <p data-testid="puzzles-done" className="text-sm">
            {t.puzzlesDone}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {!done && (
            <Button data-testid="show-answer" onClick={() => setAttempt("shown")}>
              {t.showAnswer}
            </Button>
          )}
          {onNext && (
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
  const [current, setCurrent] = useState<string | null>(null);
  const puzzles = query.data ?? [];
  const found = puzzles.findIndex((candidate) => idOf(candidate) === current);
  const index = found === -1 ? 0 : found;
  const puzzle = puzzles[index];
  const next = puzzles[index + 1];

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
            key={idOf(puzzle)}
            player={player}
            puzzle={puzzle}
            onNext={next ? () => setCurrent(idOf(next)) : null}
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
