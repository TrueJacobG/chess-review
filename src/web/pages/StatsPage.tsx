import { Link, useParams } from "react-router";
import type { Stats } from "../../shared/api.ts";
import { RatingTrend } from "../components/RatingTrend.tsx";
import { paths } from "../paths.ts";
import { useStats } from "../queries.ts";
import { t } from "../strings.ts";

const rate = (errors: number, moves: number) =>
  moves === 0 ? "-" : `${Math.round((errors / moves) * 100)}%`;

const Openings = ({ openings }: { openings: Stats["openings"] }) => (
  <table className="games" data-testid="openings">
    <thead>
      <tr>
        <th scope="col">{t.colOpening}</th>
        <th scope="col">{t.colColor}</th>
        <th scope="col">{t.colGames}</th>
        <th scope="col">{t.colRecord}</th>
        <th scope="col">{t.colAccuracy}</th>
      </tr>
    </thead>
    <tbody>
      {openings.map((opening) => (
        <tr key={`${opening.color}-${opening.name}`}>
          <td>{opening.name}</td>
          <td>{opening.color === "w" ? t.white : t.black}</td>
          <td>{opening.games}</td>
          <td>
            {opening.wins} / {opening.draws} / {opening.losses}
          </td>
          <td>{opening.averageAccuracy ?? "-"}</td>
        </tr>
      ))}
    </tbody>
  </table>
);

const Phases = ({ phases }: { phases: Stats["phases"] }) => (
  <table className="games" data-testid="phases">
    <thead>
      <tr>
        <th scope="col">{t.colPhase}</th>
        <th scope="col">{t.colMoves}</th>
        <th scope="col">{t.colLoss}</th>
        <th scope="col">{t.colBlunders}</th>
      </tr>
    </thead>
    <tbody>
      {phases.map((phase) => (
        <tr key={phase.phase} data-testid={`phase-${phase.phase}`}>
          <td>{t.phaseNames[phase.phase]}</td>
          <td>{phase.moves}</td>
          <td>{phase.averageLoss ?? "-"}</td>
          <td>{phase.blunders}</td>
        </tr>
      ))}
    </tbody>
  </table>
);

const StatsBody = ({ stats }: { stats: Stats }) => {
  const { totals, timeTrouble: clock } = stats;
  const hasClock = clock.low.moves + clock.normal.moves > 0;
  return (
    <>
      <p data-testid="totals">{t.totalsLine(totals.games, totals.analyzed)}</p>
      <p>
        {t.record(totals.wins, totals.draws, totals.losses)}. {t.averageAccuracy}:{" "}
        {totals.averageAccuracy ?? "-"}
      </p>
      <h2>{t.ratingTitle}</h2>
      <RatingTrend trend={stats.ratingTrend} />
      <h2>{t.openingsTitle}</h2>
      <Openings openings={stats.openings} />
      <h2>{t.phasesTitle}</h2>
      {totals.analyzed === 0 ? (
        <p data-testid="need-analysis">{t.needAnalysis}</p>
      ) : (
        <>
          <p className="muted">{t.phasesNote}</p>
          <Phases phases={stats.phases} />
          <h2>{t.timeTitle}</h2>
          <p data-testid="time-trouble">
            {hasClock
              ? t.timeLine(
                  clock.thresholdSeconds,
                  rate(clock.low.errors, clock.low.moves),
                  rate(clock.normal.errors, clock.normal.moves),
                )
              : t.noClockData}
          </p>
        </>
      )}
    </>
  );
};

const StatsPageFor = ({ username }: { username: string }) => {
  const query = useStats(username);
  return (
    <main>
      <Link to={paths.player(username)} data-testid="back">
        {t.back}
      </Link>
      <h1>{t.statsTitle(username)}</h1>
      {query.isPending && <p data-testid="loading">{t.loading}</p>}
      {query.isError && <p role="alert">{t.loadFailed}</p>}
      {query.data && <StatsBody stats={query.data} />}
    </main>
  );
};

export const StatsPage = () => {
  const { username } = useParams();
  return username ? <StatsPageFor username={username} /> : null;
};
