import type { Stats } from "../shared/api.ts";

const num = (value: number | null) => (value === null ? "-" : String(value));

const percent = (part: number, whole: number) =>
  whole === 0 ? "-" : `${Math.round((part / whole) * 100)}%`;

const record = (r: { wins: number; draws: number; losses: number }) =>
  `${r.wins}W ${r.draws}D ${r.losses}L`;

const trendLines = (trend: Stats["ratingTrend"]): string[] => {
  const classes = [...new Set(trend.map((point) => point.timeClass))];
  return classes.map((timeClass) => {
    const points = trend.filter((point) => point.timeClass === timeClass);
    const first = points[0]?.rating;
    const last = points.at(-1)?.rating;
    return `  ${timeClass.padEnd(8)} ${first} -> ${last} (${points.length} games)`;
  });
};

export const formatStats = (stats: Stats): string => {
  const { totals, openings, phases, timeTrouble: clock } = stats;
  return [
    `Games: ${totals.games} (${record(totals)}), ${totals.analyzed} analyzed, average accuracy ${num(totals.averageAccuracy)}`,
    "",
    "Most played openings",
    ...openings.map(
      (o) =>
        `  ${o.color === "w" ? "White" : "Black"}  ${o.name.padEnd(28)} ${String(o.games).padStart(3)} games  ${record(o).padEnd(11)} accuracy ${num(o.averageAccuracy)}`,
    ),
    "",
    "Where you lose points (analyzed games, win chance points per move)",
    ...phases.map(
      (p) =>
        `  ${p.phase.padEnd(11)} ${String(p.moves).padStart(4)} moves  ${num(p.averageLoss).padStart(6)} lost per move  ${p.blunders} blunders`,
    ),
    "",
    `Mistakes and blunders by clock (limit ${clock.thresholdSeconds}s)`,
    `  under limit: ${clock.low.errors} of ${clock.low.moves} moves (${percent(clock.low.errors, clock.low.moves)})`,
    `  otherwise:   ${clock.normal.errors} of ${clock.normal.moves} moves (${percent(clock.normal.errors, clock.normal.moves)})`,
    "",
    "Rating",
    ...trendLines(stats.ratingTrend),
  ].join("\n");
};
