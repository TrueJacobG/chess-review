import { t } from "../strings.ts";

type Props = {
  wins: number[];
  ply: number;
  onSelect: (ply: number) => void;
  slots?: number;
};

const WIDTH = 600;
const HEIGHT = 120;

export const EvalGraph = ({ wins, ply, onSelect, slots = wins.length }: Props) => {
  if (wins.length === 0) return null;
  const step = WIDTH / (slots - 1 || 1);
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
