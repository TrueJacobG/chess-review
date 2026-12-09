import { useDeferredValue, useEffect, useRef } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { type GameSummary, gamesQuerySchema, timeClasses } from "../../shared/api.ts";
import type { GamesFilter } from "../api.ts";
import { paths } from "../paths.ts";
import {
  describeError,
  useAnalyzeLatest,
  useAutoSync,
  useGames,
  useRefresh,
} from "../queries.ts";
import { t } from "../strings.ts";

const RESULTS = { win: t.win, loss: t.loss, draw: t.draw };
const BATCH_SIZE = 10;
const ANALYSIS_STATES = {
  queued: t.queuedShort,
  running: t.runningShort,
  failed: t.failedShort,
};

const analysisText = (game: GameSummary) => {
  if (game.analysis) return ANALYSIS_STATES[game.analysis];
  return game.analyzed ? t.analyzed : t.notAnalyzed;
};
const filterSchema = gamesQuerySchema.omit({ offset: true, limit: true });

const signed = (value: number) => (value > 0 ? `+${value}` : String(value));

const timeClassNames: Record<string, string> = t.timeClassNames;
const timeClassName = (timeClass: string) => timeClassNames[timeClass] ?? timeClass;

const GameRow = ({ game, username }: { game: GameSummary; username: string }) => (
  <tr data-testid={`game-${game.uuid}`}>
    <td>
      <Link to={paths.game(username, game.uuid)} data-testid={`open-${game.uuid}`}>
        {game.playedAt.slice(0, 10)}
      </Link>
    </td>
    <td>{timeClassName(game.timeClass)}</td>
    <td>
      {game.opponent} ({game.opponentRating})
    </td>
    <td>{game.color === "w" ? t.white : t.black}</td>
    <td className={`result-${game.result}`}>{RESULTS[game.result]}</td>
    <td>
      {game.rating}
      {game.ratingChange !== null && (
        <span className="muted"> {signed(game.ratingChange)}</span>
      )}
    </td>
    <td>{game.opening}</td>
    <td>{game.accuracy.mine ?? "-"}</td>
    <td data-testid={`status-${game.uuid}`}>{analysisText(game)}</td>
  </tr>
);

const LoadMore = ({ onVisible, busy }: { onVisible: () => void; busy: boolean }) => {
  const ref = useRef<HTMLButtonElement>(null);
  const latest = useRef(onVisible);
  latest.current = onVisible;

  useEffect(() => {
    const element = ref.current;
    if (!element || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) latest.current();
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <button
      ref={ref}
      type="button"
      data-testid="load-more"
      disabled={busy}
      onClick={onVisible}
    >
      {busy ? t.loading : t.loadMore}
    </button>
  );
};

type SelectProps = {
  name: keyof GamesFilter;
  label: string;
  options: [string, string][];
  value: string | undefined;
  onChange: (name: keyof GamesFilter, value: string) => void;
};

const FilterSelect = ({ name, label, options, value, onChange }: SelectProps) => (
  <label>
    <span>{label}</span>
    <select
      data-testid={`filter-${name}`}
      value={value ?? ""}
      onChange={(event) => onChange(name, event.target.value)}
    >
      <option value="">{t.filterAny}</option>
      {options.map(([optionValue, text]) => (
        <option key={optionValue} value={optionValue}>
          {text}
        </option>
      ))}
    </select>
  </label>
);

const Filters = ({
  filter,
  onChange,
}: {
  filter: GamesFilter;
  onChange: (name: keyof GamesFilter, value: string) => void;
}) => (
  <div className="filters">
    <FilterSelect
      name="timeClass"
      label={t.filterTimeClass}
      value={filter.timeClass}
      onChange={onChange}
      options={timeClasses.map((timeClass) => [timeClass, t.timeClassNames[timeClass]])}
    />
    <FilterSelect
      name="result"
      label={t.filterResult}
      value={filter.result}
      onChange={onChange}
      options={[
        ["win", t.win],
        ["loss", t.loss],
        ["draw", t.draw],
      ]}
    />
    <FilterSelect
      name="color"
      label={t.filterColor}
      value={filter.color}
      onChange={onChange}
      options={[
        ["w", t.white],
        ["b", t.black],
      ]}
    />
    <FilterSelect
      name="analyzed"
      label={t.filterAnalysis}
      value={filter.analyzed}
      onChange={onChange}
      options={[
        ["yes", t.analyzed],
        ["no", t.notAnalyzed],
      ]}
    />
    <label>
      <span>{t.filterOpponent}</span>
      <input
        data-testid="filter-opponent"
        value={filter.opponent ?? ""}
        onChange={(event) => onChange("opponent", event.target.value)}
      />
    </label>
  </div>
);

const AnalyzeLatest = ({ username }: { username: string }) => {
  const batch = useAnalyzeLatest(username);
  return (
    <div className="sync">
      <button
        type="button"
        data-testid="analyze-latest"
        disabled={batch.isPending}
        onClick={() => batch.mutate(BATCH_SIZE)}
      >
        {t.analyzeLatest(BATCH_SIZE)}
      </button>
      {batch.data && (
        <span className="muted" data-testid="batch-queued">
          {t.batchQueued(batch.data.queued)}
        </span>
      )}
      {batch.isError && (
        <span role="alert" data-testid="batch-error">
          {describeError(batch.error)}
        </span>
      )}
    </div>
  );
};

const SyncStatus = ({ username }: { username: string }) => {
  const auto = useAutoSync(username);
  const refresh = useRefresh(username);
  const busy = auto.isFetching || refresh.isPending;
  const error = refresh.error ?? auto.error;

  return (
    <div className="sync">
      <button
        type="button"
        data-testid="refresh"
        disabled={busy}
        onClick={() => refresh.mutate()}
      >
        {t.refresh}
      </button>
      {busy && <span data-testid="syncing">{t.syncing}</span>}
      {!busy && error && (
        <span role="alert" data-testid="sync-error">
          {describeError(error)}
        </span>
      )}
      {!busy && !error && auto.data && (
        <span className="muted" data-testid="sync-done">
          {t.syncDone(auto.data.gamesStored)}
        </span>
      )}
    </div>
  );
};

const History = ({ username, filter }: { username: string; filter: GamesFilter }) => {
  const games = useGames(username, filter);
  const rows = games.data?.pages.flatMap((page) => page.games) ?? [];
  const total = games.data?.pages[0]?.total ?? 0;
  const filtered = Object.values(filter).some((value) => value);

  if (games.isPending) return <p data-testid="loading">{t.loading}</p>;
  if (games.isError) return <p role="alert">{t.loadFailed}</p>;
  if (rows.length === 0) {
    return filtered ? (
      <p data-testid="empty-filtered">{t.emptyFiltered}</p>
    ) : (
      <p data-testid="empty">{t.emptyGames}</p>
    );
  }
  return (
    <>
      <p className="muted" data-testid="total">
        {t.totalGames(total)}
      </p>
      <table className="games">
        <thead>
          <tr>
            <th scope="col">{t.colWhen}</th>
            <th scope="col">{t.filterTimeClass}</th>
            <th scope="col">{t.colOpponent}</th>
            <th scope="col">{t.colColor}</th>
            <th scope="col">{t.colResult}</th>
            <th scope="col">{t.colRating}</th>
            <th scope="col">{t.colOpeningName}</th>
            <th scope="col">{t.colAccuracy}</th>
            <th scope="col">{t.colStatus}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((game) => (
            <GameRow key={game.uuid} game={game} username={username} />
          ))}
        </tbody>
      </table>
      {games.hasNextPage && (
        <LoadMore
          busy={games.isFetchingNextPage}
          onVisible={() => {
            if (!games.isFetchingNextPage) void games.fetchNextPage();
          }}
        />
      )}
    </>
  );
};

const PlayerPageFor = ({ username }: { username: string }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const parsed = filterSchema.safeParse(Object.fromEntries(searchParams));
  const filter: GamesFilter = parsed.success ? parsed.data : {};
  const opponent = useDeferredValue(filter.opponent);

  const change = (name: keyof GamesFilter, value: string) =>
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value) next.set(name, value);
        else next.delete(name);
        return next;
      },
      { replace: true },
    );

  return (
    <main>
      <nav className="crumbs">
        <Link to={paths.home} data-testid="home">
          {t.players}
        </Link>
      </nav>
      <header className="page-header">
        <h1>{t.gamesTitle(username)}</h1>
        <Link to={paths.stats(username)} data-testid="stats-link">
          {t.statsLink}
        </Link>
      </header>
      <SyncStatus username={username} />
      <AnalyzeLatest username={username} />
      <Filters filter={filter} onChange={change} />
      <History username={username} filter={{ ...filter, opponent }} />
    </main>
  );
};

export const PlayerPage = () => {
  const { username } = useParams();
  return username ? <PlayerPageFor key={username} username={username} /> : null;
};
