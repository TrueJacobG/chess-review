import type { MoveReviewDto } from "../../shared/api.ts";
import { lineToSan } from "../chess.ts";
import { formatScore, moveLabel, moverWin } from "../format.ts";
import { t } from "../strings.ts";

type Props = {
  move: MoveReviewDto;
  showBest: boolean;
  onToggleBest: () => void;
};

const Advice = ({ move }: { move: MoveReviewDto }) => {
  if (move.classification === "best") return <p>{t.bestNote}</p>;
  if (move.classification === "good") return <p>{t.goodNote}</p>;
  const line = lineToSan(move.fenBefore, move.bestPv);
  const [best] = line;
  return (
    <>
      <p data-testid="win-change">
        {t.winChance(
          moverWin(move.whiteWinBefore, move.color),
          moverWin(move.whiteWinAfter, move.color),
        )}
      </p>
      {best && (
        <p data-testid="best-move">{t.bestWas(best, formatScore(move.scoreBefore))}</p>
      )}
      {line.length > 1 && (
        <p>
          {t.engineLine}: <span data-testid="best-line">{line.join(" ")}</span>
        </p>
      )}
    </>
  );
};

export const MoveInsight = ({ move, showBest, onToggleBest }: Props) => {
  const hasBest = move.classification !== "best" && move.classification !== "good";
  return (
    <section className="insight" data-testid="insight">
      <h3>
        {moveLabel(move)}{" "}
        <span className={`badge cls-${move.classification}`} data-testid="badge">
          {t.classification[move.classification]}
        </span>
      </h3>
      <Advice move={move} />
      {hasBest && move.bestUci && (
        <button type="button" data-testid="toggle-best" onClick={onToggleBest}>
          {showBest ? t.showPlayed : t.showBest}
        </button>
      )}
    </section>
  );
};
