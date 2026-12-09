import type { Stats } from "../../shared/api.ts";
import { t } from "../strings.ts";

type Props = { trend: Stats["ratingTrend"] };

const WIDTH = 600;
const HEIGHT = 160;
const PAD = 8;
const COLORS = ["#2f6fed", "#d2691e", "#1f8a4c", "#a64ca6"];

export const RatingTrend = ({ trend }: Props) => {
  if (trend.length === 0) return <p>{t.noRating}</p>;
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
    <figure className="rating" data-testid="rating-trend">
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`}>
        <title>{t.ratingChart}</title>
        {classes.map((timeClass, index) => (
          <polyline
            key={timeClass}
            fill="none"
            stroke={COLORS[index % COLORS.length]}
            strokeWidth="2"
            points={trend
              .filter((point) => point.timeClass === timeClass)
              .map((point) => `${x(Date.parse(point.playedAt))},${y(point.rating)}`)
              .join(" ")}
          />
        ))}
      </svg>
      <figcaption>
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
