import type { ReactNode } from "react";
import { useParams } from "react-router";
import type { Stats } from "../../shared/api.ts";
import type { Player, Site } from "../../shared/player.ts";
import { RatingTrend } from "../components/RatingTrend.tsx";
import { Card, Shell } from "../components/ui.tsx";
import { paths } from "../paths.ts";
import { useStats } from "../queries.ts";
import { t } from "../strings.ts";

const rate = (errors: number, moves: number) =>
  moves === 0 ? "-" : `${Math.round((errors / moves) * 100)}%`;

const TH = "px-4 py-2 text-left text-xs font-medium text-muted";
const TD = "px-4 py-2.5 tabular-nums";

const Table = ({
  head,
  children,
  testId,
}: {
  head: string[];
  children: ReactNode;
  testId: string;
}) => (
  <div className="overflow-x-auto rounded-xl border border-line bg-surface">
    <table className="w-full text-sm" data-testid={testId}>
      <thead className="border-b border-line">
        <tr>
          {head.map((label) => (
            <th key={label} scope="col" className={TH}>
              {label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-line">{children}</tbody>
    </table>
  </div>
);

const Section = ({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: ReactNode;
}) => (
  <section className="space-y-3">
    <div>
      <h2 className="font-semibold">{title}</h2>
      {note && <p className="text-sm text-muted">{note}</p>}
    </div>
    {children}
  </section>
);

const Metric = ({
  label,
  value,
  testId,
}: {
  label: string;
  value: ReactNode;
  testId?: string;
}) => (
  <Card className="space-y-1">
    <p className="text-xs text-muted">{label}</p>
    <p className="text-2xl font-semibold tabular-nums" data-testid={testId}>
      {value}
    </p>
  </Card>
);

const Openings = ({ openings }: { openings: Stats["openings"] }) => (
  <Table
    testId="openings"
    head={[t.colOpening, t.colColor, t.colGames, t.colRecord, t.colAccuracy]}
  >
    {openings.map((opening) => (
      <tr key={`${opening.color}-${opening.name}`}>
        <td className={`${TD} font-medium`}>{opening.name}</td>
        <td className={TD}>{opening.color === "w" ? t.white : t.black}</td>
        <td className={TD}>{opening.games}</td>
        <td className={TD}>
          <span className="text-win">{opening.wins}</span> /{" "}
          <span className="text-muted">{opening.draws}</span> /{" "}
          <span className="text-loss">{opening.losses}</span>
        </td>
        <td className={TD}>{opening.averageAccuracy ?? "-"}</td>
      </tr>
    ))}
  </Table>
);

const Phases = ({ phases }: { phases: Stats["phases"] }) => (
  <Table testId="phases" head={[t.colPhase, t.colMoves, t.colLoss, t.colBlunders]}>
    {phases.map((phase) => (
      <tr key={phase.phase} data-testid={`phase-${phase.phase}`}>
        <td className={`${TD} font-medium`}>{t.phaseNames[phase.phase]}</td>
        <td className={TD}>{phase.moves}</td>
        <td className={TD}>{phase.averageLoss ?? "-"}</td>
        <td className={TD}>{phase.blunders}</td>
      </tr>
    ))}
  </Table>
);

const StatsBody = ({ stats }: { stats: Stats }) => {
  const { totals, timeTrouble: clock } = stats;
  const hasClock = clock.low.moves + clock.normal.moves > 0;
  return (
    <div className="space-y-10">
      <div className="grid gap-3 sm:grid-cols-3">
        <Metric label={t.colGames} value={totals.games} />
        <Metric
          label={t.colRecord}
          value={`${totals.wins} / ${totals.draws} / ${totals.losses}`}
        />
        <Metric label={t.averageAccuracy} value={totals.averageAccuracy ?? "-"} />
      </div>
      <p className="text-sm text-muted" data-testid="totals">
        {t.totalsLine(totals.games, totals.analyzed)}
      </p>
      <Section title={t.ratingTitle}>
        <Card>
          <RatingTrend trend={stats.ratingTrend} />
        </Card>
      </Section>
      <Section title={t.openingsTitle}>
        <Openings openings={stats.openings} />
      </Section>
      {totals.analyzed === 0 ? (
        <Section title={t.phasesTitle}>
          <p className="text-sm text-muted" data-testid="need-analysis">
            {t.needAnalysis}
          </p>
        </Section>
      ) : (
        <>
          <Section title={t.phasesTitle} note={t.phasesNote}>
            <Phases phases={stats.phases} />
          </Section>
          <Section title={t.timeTitle}>
            <Card>
              <p className="text-sm" data-testid="time-trouble">
                {hasClock
                  ? t.timeLine(
                      clock.thresholdSeconds,
                      rate(clock.low.errors, clock.low.moves),
                      rate(clock.normal.errors, clock.normal.moves),
                    )
                  : t.noClockData}
              </p>
            </Card>
          </Section>
        </>
      )}
    </div>
  );
};

const StatsPageFor = ({ player }: { player: Player }) => {
  const query = useStats(player);
  return (
    <Shell
      crumbs={[
        { label: player.username, to: paths.player(player) },
        { label: t.statsLink },
      ]}
    >
      <h1 className="mb-8 text-2xl font-semibold tracking-tight">
        {t.statsTitle(player.username)}
      </h1>
      {query.isPending && (
        <p className="text-muted" data-testid="loading">
          {t.loading}
        </p>
      )}
      {query.isError && (
        <p role="alert" className="text-loss">
          {t.loadFailed}
        </p>
      )}
      {query.data && <StatsBody stats={query.data} />}
    </Shell>
  );
};

export const StatsPage = ({ site }: { site: Site }) => {
  const { username } = useParams();
  return username ? <StatsPageFor player={{ site, username }} /> : null;
};
