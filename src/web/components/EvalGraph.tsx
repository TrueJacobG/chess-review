import type { Classification } from "../../shared/api.ts";
import { t } from "../strings.ts";

type Mark = { ply: number; classification: Classification };

type Props = {
  wins: number[];
  ply: number;
  onSelect: (ply: number) => void;
  slots?: number;
  marks?: Mark[];
};

const WIDTH = 600;
const HEIGHT = 100;
const MARK_COLOR: Partial<Record<Classification, string>> = {
  mistake: "var(--color-mistake)",
  blunder: "var(--color-blunder)",
};

export const EvalGraph = ({
  wins,
  ply,
  onSelect,
  slots = wins.length,
  marks = [],
}: Props) => {
  if (wins.length === 0) return null;
  const step = WIDTH / (slots - 1 || 1);
  const y = (win: number) => ((100 - win) / 100) * HEIGHT;
  const points = wins.map((win, index) => `${index * step},${y(win)}`).join(" ");
  const lastX = (wins.length - 1) * step;

  return (
    <div
      className="relative h-24 overflow-hidden rounded-lg border border-line bg-zinc-800"
      data-testid="eval-graph"
    >
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="none"
        className="block size-full"
      >
        <title>{t.evalGraph}</title>
        <polygon points={`0,${HEIGHT} ${points} ${lastX},${HEIGHT}`} fill="#f4f4f5" />
        <line
          x1="0"
          x2={WIDTH}
          y1={HEIGHT / 2}
          y2={HEIGHT / 2}
          stroke="#a1a1aa"
          strokeDasharray="4"
          vectorEffect="non-scaling-stroke"
        />
        <line
          x1={ply * step}
          x2={ply * step}
          y1="0"
          y2={HEIGHT}
          stroke="var(--color-accent)"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />
        {marks.flatMap((mark) => {
          const color = MARK_COLOR[mark.classification];
          const win = wins[mark.ply];
          return color && win !== undefined
            ? [
                <circle
                  key={mark.ply}
                  cx={mark.ply * step}
                  cy={y(win)}
                  r="3"
                  fill={color}
                  vectorEffect="non-scaling-stroke"
                />,
              ]
            : [];
        })}
      </svg>
      <div className="absolute inset-0 flex">
        {wins.map((_win, index) => (
          <button
            type="button"
            // biome-ignore lint/suspicious/noArrayIndexKey: the index is the ply
            key={index}
            tabIndex={-1}
            aria-label={t.goToMove(index)}
            data-testid={`graph-ply-${index}`}
            className="flex-1 hover:bg-white/10"
            onClick={() => onSelect(index)}
          />
        ))}
        {slots > wins.length && <div style={{ flex: slots - wins.length }} />}
      </div>
    </div>
  );
};
