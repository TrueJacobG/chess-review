import type { Stats } from "../../shared/api.ts";
import { t } from "../strings.ts";

type Props = { trend: Stats["ratingTrend"] };

const WIDTH = 600;
const HEIGHT = 160;
const PAD = 8;
const COLORS = ["#6366f1", "#f97316", "#22c55e", "#ec4899"];

export const RatingTrend = ({ trend }: Props) => {
  if (trend.length === 0) return <p className="text-sm text-muted">{t.noRating}</p>;
  const times = trend.map((point) => Date.parse(point.playedAt));
  const ratings = trend.map((point) => point.rating);
  const [minTime, maxTime] = [Math.min(...times), Math.max(...times)];
  const [minRating, maxRating] = [Math.min(...ratings), Math.max(...ratings)];
  const x = (time: number) =>
    PAD + ((time - minTime) / (maxTime - minTime || 1)) * (WIDTH - 2 * PAD);
  const y = (rating: number) =>
    HEIGHT -
    PAD -
    ((rating - minRating) / (maxRating - minRating || 1)) * (HEIGHT - 2 * PAD);
  const classes = [...new Set(trend.map((point) => point.timeClass))];

  return (
    <figure className="m-0 space-y-2" data-testid="rating-trend">
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="h-40 w-full">
        <title>{t.ratingChart}</title>
        {classes.map((timeClass, index) => (
          <polyline
            key={timeClass}
            fill="none"
            stroke={COLORS[index % COLORS.length]}
            strokeWidth="2"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
            points={trend
              .filter((point) => point.timeClass === timeClass)
              .map((point) => `${x(Date.parse(point.playedAt))},${y(point.rating)}`)
              .join(" ")}
          />
        ))}
      </svg>
      <figcaption className="flex flex-wrap gap-4 text-xs font-medium">
        {classes.map((timeClass, index) => {
          const own = trend
            .filter((point) => point.timeClass === timeClass)
            .map((point) => point.rating);
          return (
            <span key={timeClass} style={{ color: COLORS[index % COLORS.length] }}>
              {timeClass} {Math.min(...own)}-{Math.max(...own)}{" "}
            </span>
          );
        })}
      </figcaption>
    </figure>
  );
};
