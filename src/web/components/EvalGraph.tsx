import type { MoveReviewDto } from "../../shared/api.ts";
import { t } from "../strings.ts";

type Props = {
  moves: MoveReviewDto[];
  ply: number;
  onSelect: (ply: number) => void;
};

const WIDTH = 600;
const HEIGHT = 120;

export const EvalGraph = ({ moves, ply, onSelect }: Props) => {
  const first = moves[0];
  if (!first) return null;
  const wins = [first.whiteWinBefore, ...moves.map((move) => move.whiteWinAfter)];
  const step = WIDTH / (wins.length - 1 || 1);
  const y = (win: number) => ((100 - win) / 100) * HEIGHT;
  const points = wins.map((win, index) => `${index * step},${y(win)}`).join(" ");

  return (
    <div className="eval-graph" data-testid="eval-graph">
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none">
        <title>{t.evalGraph}</title>
        <rect width={WIDTH} height={HEIGHT} className="graph-bg" />
        <line x1="0" x2={WIDTH} y1={HEIGHT / 2} y2={HEIGHT / 2} className="graph-mid" />
        <polyline points={points} className="graph-line" />
        <circle cx={ply * step} cy={y(wins[ply] ?? 50)} r="4" className="graph-dot" />
      </svg>
      <div className="graph-hits">
        {wins.map((win, index) => {
          const x = index * step;
          return (
            <button
              type="button"
              key={`${x}-${win}`}
              tabIndex={-1}
              aria-label={t.goToMove(index)}
              data-testid={`graph-ply-${index}`}
              onClick={() => onSelect(index)}
            />
          );
        })}
      </div>
    </div>
  );
};
