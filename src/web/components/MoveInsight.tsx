import type { MoveReviewDto } from "../../shared/api.ts";
import { lineToSan } from "../chess.ts";
import { formatScore, moveLabel, moverWin } from "../format.ts";
import { t } from "../strings.ts";
import { Button, Card, Chip } from "./ui.tsx";

type Props = {
  move: MoveReviewDto;
  onPlayLine: () => void;
  onPlayFromBest: () => void;
};

const isError = (move: MoveReviewDto) =>
  move.classification !== "best" && move.classification !== "good";

const Advice = ({ move }: { move: MoveReviewDto }) => {
  if (move.classification === "best") return <p className="text-sm">{t.bestNote}</p>;
  if (move.classification === "good") return <p className="text-sm">{t.goodNote}</p>;
  const line = lineToSan(move.fenBefore, move.bestPv);
  const [best] = line;
  return (
    <div className="space-y-1 text-sm">
      <p data-testid="win-change" className="text-muted">
        {t.winChance(
          moverWin(move.whiteWinBefore, move.color),
          moverWin(move.whiteWinAfter, move.color),
        )}
      </p>
      {best && (
        <p data-testid="best-move" className="font-medium">
          {t.bestWas(best, formatScore(move.scoreBefore))}
        </p>
      )}
      {line.length > 1 && (
        <p className="text-muted">
          {t.engineLine}: <span data-testid="best-line">{line.join(" ")}</span>
        </p>
      )}
    </div>
  );
};

export const MoveInsight = ({ move, onPlayLine, onPlayFromBest }: Props) => (
  <Card className="space-y-3" data-testid="insight">
    <div className="flex items-center justify-between gap-2">
      <h3 className="font-semibold tabular-nums">{moveLabel(move)}</h3>
      <Chip tone={move.classification} data-testid="badge">
        {t.classification[move.classification]}
      </Chip>
    </div>
    <Advice move={move} />
    {isError(move) && move.bestPv.length > 0 && (
      <div className="flex flex-wrap gap-2">
        <Button data-testid="play-line" onClick={onPlayLine}>
          {t.playLine}
        </Button>
        <Button variant="primary" data-testid="play-better" onClick={onPlayFromBest}>
          {t.playFromBest}
        </Button>
      </div>
    )}
  </Card>
);
