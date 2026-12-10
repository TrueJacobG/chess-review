import type { Explore, Turn } from "../explore.ts";
import { describeError } from "../queries.ts";
import { t } from "../strings.ts";
import { Button, Card, cx } from "./ui.tsx";

type Props = {
  explore: Explore;
  turn: Turn;
  failure: unknown;
  onUndo: () => void;
  onReset: () => void;
  onRetry: () => void;
  onExit: () => void;
};

const Status = ({
  turn,
  failure,
  onRetry,
}: Pick<Props, "turn" | "failure" | "onRetry">) => {
  if (failure !== null) {
    return (
      <div className="flex items-center gap-2 text-sm text-loss" role="alert">
        <span data-testid="explore-error">{describeError(failure)}</span>
        <Button variant="ghost" data-testid="explore-retry" onClick={onRetry}>
          {t.retry}
        </Button>
      </div>
    );
  }
  const text = {
    you: t.yourMove,
    engine: t.engineThinking,
    over: turn.kind === "over" && turn.result === "checkmate" ? t.checkmate : t.drawn,
  }[turn.kind];
  return (
    <p className="text-sm text-muted" data-testid="explore-status">
      {text}
    </p>
  );
};

export const ExplorePanel = ({
  explore,
  turn,
  failure,
  onUndo,
  onReset,
  onRetry,
  onExit,
}: Props) => (
  <Card className="space-y-3" data-testid="explore-panel">
    <div className="flex items-center justify-between gap-2">
      <h3 className="font-semibold">{t.exploring}</h3>
      <Button variant="ghost" data-testid="explore-exit" onClick={onExit}>
        {t.backToGame}
      </Button>
    </div>
    <div className="flex min-h-7 flex-wrap gap-1">
      {explore.moves.map((move, index) => (
        <span
          key={move.fenAfter}
          data-testid={`explore-move-${index + 1}`}
          className={cx(
            "rounded-md px-2 py-1 text-sm font-medium",
            move.by === "you" ? "bg-accent-soft text-accent" : "bg-subtle",
          )}
        >
          {move.san}
        </span>
      ))}
    </div>
    <Status turn={turn} failure={failure} onRetry={onRetry} />
    <div className="flex gap-2">
      <Button
        data-testid="explore-undo"
        disabled={explore.moves.length === 0}
        onClick={onUndo}
      >
        {t.undo}
      </Button>
      <Button
        data-testid="explore-reset"
        disabled={explore.moves.length === 0}
        onClick={onReset}
      >
        {t.reset}
      </Button>
    </div>
  </Card>
);
