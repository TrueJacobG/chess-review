import { useState } from "react";
import type { Classification, GameDetail, MoveReviewDto } from "../../shared/api.ts";
import { track } from "../analytics.ts";
import { type LineStep, playLine, squaresOf } from "../chess.ts";
import {
  currentFen,
  type Explore,
  outcomeOf,
  playMove,
  resetExplore,
  startExplore,
  undoExplore,
} from "../explore.ts";
import { formatScore, moveLabel } from "../format.ts";
import { usePositionEval } from "../queries.ts";
import { t } from "../strings.ts";
import { useKeys } from "../useKeys.ts";
import { BoardControls } from "./BoardControls.tsx";
import { type Arrow, BoardPanel } from "./BoardPanel.tsx";
import { EvalGraph } from "./EvalGraph.tsx";
import { ExplorePanel } from "./ExplorePanel.tsx";
import { MoveInsight } from "./MoveInsight.tsx";
import { MoveList } from "./MoveList.tsx";
import { Button, Card, cx, TEXT_TONE } from "./ui.tsx";

type Props = { game: GameDetail["game"]; review: NonNullable<GameDetail["review"]> };
type LineMode = { ply: number; index: number };

const CLASSES: Classification[] = ["best", "good", "inaccuracy", "mistake", "blunder"];
const ERRORS = new Set<Classification>(["inaccuracy", "mistake", "blunder"]);
const ARROW = {
  played: "rgba(79, 70, 229, 0.8)",
  best: "rgba(22, 163, 74, 0.85)",
  line: "rgba(22, 163, 74, 0.85)",
};

const arrowOf = (uci: string, color: string): Arrow => {
  const { from, to } = squaresOf(uci);
  return { startSquare: from, endSquare: to, color };
};

const sideToMove = (fen: string | undefined): "w" | "b" | null =>
  fen?.split(" ")[1] === "b" ? "b" : fen ? "w" : null;

const clamp = (value: number, max: number) => Math.min(max, Math.max(0, value));

const moveArrows = (move: MoveReviewDto | undefined): Arrow[] => {
  if (!move) return [];
  const played = arrowOf(move.uci, ARROW.played);
  const showBest =
    ERRORS.has(move.classification) && move.bestUci && move.bestUci !== move.uci;
  return showBest && move.bestUci
    ? [played, arrowOf(move.bestUci, ARROW.best)]
    : [played];
};

const Summary = ({ game, review }: Props) => {
  const count = (color: "w" | "b", classification: Classification) =>
    review.moves.filter((m) => m.color === color && m.classification === classification)
      .length;
  const theirs = game.color === "w" ? "b" : "w";
  return (
    <Card className="grid grid-cols-[1fr_auto_auto] gap-x-6 gap-y-1 text-sm">
      <span />
      <span className="text-right text-xs text-muted">{t.you}</span>
      <span className="text-right text-xs text-muted">{t.opponent}</span>
      <span className="font-medium">{t.accuracy}</span>
      <span
        className="text-right text-lg font-semibold tabular-nums"
        data-testid="accuracy-mine"
      >
        {game.accuracy.mine ?? "-"}
      </span>
      <span
        className="text-right text-lg font-semibold tabular-nums"
        data-testid="accuracy-theirs"
      >
        {game.accuracy.theirs ?? "-"}
      </span>
      {CLASSES.map((classification) => (
        <div
          key={classification}
          className="contents"
          data-testid={`count-${classification}`}
        >
          <span className={TEXT_TONE[classification]}>
            {t.classification[classification]}
          </span>
          <span className="text-right tabular-nums">
            {count(game.color, classification)}
          </span>
          <span className="text-right tabular-nums">{count(theirs, classification)}</span>
        </div>
      ))}
      <p className="col-span-3 mt-2 text-xs text-muted">
        {t.engineInfo(review.engine, review.depth)}
      </p>
    </Card>
  );
};

type LinePanelProps = {
  move: MoveReviewDto;
  steps: LineStep[];
  index: number;
  onSelect: (index: number) => void;
  onExit: () => void;
};

const LinePanel = ({ move, steps, index, onSelect, onExit }: LinePanelProps) => (
  <Card className="space-y-3" data-testid="line-panel">
    <div className="flex items-center justify-between gap-2">
      <h3 className="font-semibold">{t.lineFrom(moveLabel(move))}</h3>
      <Button variant="ghost" data-testid="line-exit" onClick={onExit}>
        {t.backToGame}
      </Button>
    </div>
    <div className="flex flex-wrap gap-1">
      {steps.map((step, stepIndex) => (
        <button
          type="button"
          key={step.fenAfter}
          data-testid={`line-step-${stepIndex + 1}`}
          aria-current={stepIndex + 1 === index ? "step" : undefined}
          className={cx(
            "rounded-md px-2 py-1 text-sm font-medium hover:bg-subtle",
            stepIndex + 1 === index && "bg-accent-soft text-accent",
          )}
          onClick={() => onSelect(stepIndex + 1)}
        >
          {step.san}
        </button>
      ))}
    </div>
    <p className="text-xs text-muted">{t.lineHint}</p>
  </Card>
);

export const ReviewView = ({ game, review }: Props) => {
  const { moves } = review;
  const [ply, setPly] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [line, setLine] = useState<LineMode | null>(null);
  const [explore, setExplore] = useState<Explore | null>(null);
  const exploreFen = explore ? currentFen(explore) : null;
  const outcome = explore ? outcomeOf(explore) : null;
  const exploreToMove = sideToMove(exploreFen ?? undefined) ?? "w";
  const exploreEval = usePositionEval(exploreFen);
  const live = exploreEval.data;
  const freshEval = exploreEval.isPlaceholderData ? undefined : live;
  const exploreBest = !outcome && freshEval?.bestUci ? freshEval.bestUci : null;

  const showExplore = (next: Explore | null) => {
    if (!next) return false;
    if (!explore) track("explore", "review");
    setExplore(next);
    return true;
  };
  const exitExplore = () => setExplore(null);

  const move = moves[ply - 1];
  const lineMove = line ? moves[line.ply - 1] : undefined;
  const steps = lineMove ? playLine(lineMove.fenBefore, lineMove.bestPv) : [];
  const ownErrors = moves.filter(
    (candidate) => candidate.color === game.color && ERRORS.has(candidate.classification),
  );
  const nextError = ownErrors.find((candidate) => candidate.ply > ply) ?? ownErrors[0];
  const prevError =
    ownErrors.findLast((candidate) => candidate.ply < ply) ?? ownErrors.at(-1);

  const goTo = (target: number) => {
    exitExplore();
    setLine(null);
    setPly(clamp(target, moves.length));
  };
  const stepLine = (target: number) =>
    setLine((current) => current && { ...current, index: clamp(target, steps.length) });
  const step = (delta: number) => {
    if (explore) return;
    if (line) stepLine(line.index + delta);
    else goTo(ply + delta);
  };

  useKeys({
    ArrowLeft: () => step(-1),
    ArrowRight: () => step(1),
    Home: () => step(-moves.length),
    End: () => step(moves.length),
    f: () => setFlipped((current) => !current),
    Escape: () => {
      exitExplore();
      setLine(null);
    },
  });

  const base = game.color === "w" ? "white" : "black";
  const orientation = flipped ? (base === "white" ? "black" : "white") : base;
  const wins = moves[0]
    ? [moves[0].whiteWinBefore, ...moves.map((played) => played.whiteWinAfter)]
    : [];
  const scores = moves[0]
    ? [moves[0].scoreBefore, ...moves.map((played) => played.scoreAfter)]
    : [];
  const lineStep = line ? steps[line.index - 1] : undefined;
  const nextLineStep = line ? steps[line.index] : undefined;
  const reviewFen = lineMove
    ? (lineStep?.fenAfter ?? lineMove.fenBefore)
    : (move?.fenAfter ?? moves[0]?.fenBefore);
  const reviewArrows = lineMove
    ? nextLineStep
      ? [arrowOf(nextLineStep.uci, ARROW.line)]
      : []
    : moveArrows(move);
  const evalPly = lineMove ? lineMove.ply - 1 : ply;
  const reviewScore = scores[evalPly];

  const board = explore
    ? {
        fen: exploreFen ?? undefined,
        arrows: exploreBest ? [arrowOf(exploreBest, ARROW.best)] : [],
        whiteWin: live?.whiteWin ?? null,
        scoreText: live ? formatScore(live.score) : null,
        movable: outcome ? null : exploreToMove,
        onMove: (uci: string) => showExplore(playMove(explore, uci)),
      }
    : {
        fen: reviewFen,
        arrows: reviewArrows,
        whiteWin: wins[evalPly] ?? null,
        scoreText: reviewScore ? formatScore(reviewScore) : null,
        movable: sideToMove(reviewFen),
        onMove: (uci: string) =>
          reviewFen ? showExplore(startExplore(reviewFen, uci)) : false,
      };

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,600px)_minmax(0,1fr)]">
      <BoardPanel {...board} orientation={orientation}>
        <BoardControls
          onStart={() => step(-moves.length)}
          onPrev={() => step(-1)}
          onNext={() => step(1)}
          onEnd={() => step(moves.length)}
          onFlip={() => setFlipped((current) => !current)}
        >
          {prevError && (
            <Button data-testid="prev-mistake" onClick={() => goTo(prevError.ply)}>
              {t.previousMistake}
            </Button>
          )}
          {nextError ? (
            <Button data-testid="next-mistake" onClick={() => goTo(nextError.ply)}>
              {t.nextMistake}
            </Button>
          ) : (
            <span className="text-sm text-muted" data-testid="no-mistakes">
              {t.noMistakes}
            </span>
          )}
        </BoardControls>
        {!explore && <p className="text-xs text-muted">{t.dragHint}</p>}
      </BoardPanel>
      <div className="flex min-w-0 flex-col gap-4">
        <Summary game={game} review={review} />
        <EvalGraph
          wins={wins}
          ply={ply}
          onSelect={goTo}
          marks={moves.map((played) => ({
            ply: played.ply,
            classification: played.classification,
          }))}
        />
        {explore && exploreFen ? (
          <ExplorePanel
            explore={explore}
            toMove={exploreToMove}
            outcome={outcome}
            failure={outcome ? null : exploreEval.error}
            thinking={!outcome && exploreEval.isFetching}
            onEngineMove={
              exploreBest ? () => showExplore(playMove(explore, exploreBest)) : null
            }
            onUndo={() => setExplore(undoExplore(explore))}
            onReset={() => setExplore(resetExplore(explore))}
            onRetry={() => void exploreEval.refetch()}
            onExit={exitExplore}
          />
        ) : lineMove && line ? (
          <LinePanel
            move={lineMove}
            steps={steps}
            index={line.index}
            onSelect={stepLine}
            onExit={() => setLine(null)}
          />
        ) : (
          move && (
            <MoveInsight
              move={move}
              onPlayLine={() => setLine({ ply, index: 0 })}
              onPlayFromBest={() => {
                if (move.bestUci) showExplore(startExplore(move.fenBefore, move.bestUci));
              }}
            />
          )
        )}
        <Card className="p-2">
          <MoveList moves={moves} ply={ply} onSelect={goTo} />
        </Card>
      </div>
    </div>
  );
};
