import type { Explore, Outcome } from "../explore.ts";
import { describeError } from "../queries.ts";
import { t } from "../strings.ts";
import { Button, Card } from "./ui.tsx";

type Props = {
  explore: Explore;
  toMove: "w" | "b";
  outcome: Outcome | null;
  failure: unknown;
  thinking: boolean;
  onEngineMove: (() => void) | null;
  onUndo: () => void;
  onReset: () => void;
  onRetry: () => void;
  onExit: () => void;
};

const Status = ({
  toMove,
  outcome,
  failure,
  onRetry,
}: Pick<Props, "toMove" | "outcome" | "failure" | "onRetry">) => {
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
  const outcomeText = { checkmate: t.checkmate, draw: t.drawn };
  const text = outcome ? outcomeText[outcome] : t.toMove[toMove];
  return (
    <p className="text-sm text-muted" data-testid="explore-status">
      {text}
    </p>
  );
};

export const ExplorePanel = ({
  explore,
  toMove,
  outcome,
  failure,
  thinking,
  onEngineMove,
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
          className="rounded-md bg-subtle px-2 py-1 text-sm font-medium"
        >
          {move.san}
        </span>
      ))}
    </div>
    <Status toMove={toMove} outcome={outcome} failure={failure} onRetry={onRetry} />
    <div className="flex flex-wrap gap-2">
      <Button
        data-testid="explore-engine-move"
        disabled={onEngineMove === null}
        onClick={onEngineMove ?? undefined}
      >
        {thinking ? t.engineThinking : t.playEngineMove}
      </Button>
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
