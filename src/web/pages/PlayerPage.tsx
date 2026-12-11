import { useDeferredValue, useEffect, useRef } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { type GameSummary, gamesQuerySchema, timeClasses } from "../../shared/api.ts";
import type { Player, Site } from "../../shared/player.ts";
import type { GamesFilter } from "../api.ts";
import {
  Button,
  buttonClass,
  Chip,
  cx,
  inputClass,
  Shell,
  type Tone,
} from "../components/ui.tsx";
import { paths } from "../paths.ts";
import {
  describeError,
  useAnalyzeLatest,
  useAutoSync,
  useGames,
  useRefresh,
} from "../queries.ts";
import { t } from "../strings.ts";

const BATCH_SIZE = 10;
const filterSchema = gamesQuerySchema.omit({ offset: true, limit: true });
const timeClassNames: Record<string, string> = t.timeClassNames;
const timeClassName = (timeClass: string) => timeClassNames[timeClass] ?? timeClass;
const signed = (value: number) => (value > 0 ? `+${value}` : String(value));

const STATUS: Record<NonNullable<GameSummary["analysis"]>, [string, Tone]> = {
  queued: [t.queuedShort, "neutral"],
  running: [t.runningShort, "accent"],
  failed: [t.failedShort, "loss"],
};

const statusOf = (game: GameSummary): [string, Tone] => {
  if (game.analysis) return STATUS[game.analysis];
  return game.analyzed ? [t.analyzed, "best"] : [t.notAnalyzed, "neutral"];
};

const ROW =
  "grid grid-cols-[5.5rem_minmax(0,1fr)_4rem_5.5rem_7rem] items-center gap-3 px-4 md:grid-cols-[5.5rem_minmax(0,1fr)_4rem_5.5rem_minmax(0,1fr)_4rem_7rem]";

const GameRow = ({ game, player }: { game: GameSummary; player: Player }) => {
  const [status, tone] = statusOf(game);
  return (
    <li data-testid={`game-${game.uuid}`}>
      <Link
        to={paths.game(player, game.uuid)}
        data-testid={`open-${game.uuid}`}
        className={cx(ROW, "py-3 text-sm transition-colors hover:bg-subtle")}
      >
        <span className="flex flex-col">
          <span className="tabular-nums">{game.playedAt.slice(0, 10)}</span>
          <span className="text-xs text-muted">{timeClassName(game.timeClass)}</span>
        </span>
        <span className="flex min-w-0 items-center gap-2">
          <span
            className={cx(
              "size-2.5 shrink-0 rounded-full border border-zinc-400",
              game.color === "w" ? "bg-white" : "bg-zinc-900",
            )}
            title={game.color === "w" ? t.white : t.black}
          />
          <span className="sr-only">{game.color === "w" ? t.white : t.black}</span>
          <span className="truncate font-medium">{game.opponent}</span>
          <span className="text-muted tabular-nums">({game.opponentRating})</span>
        </span>
        <span>
          <Chip tone={game.result}>{t.results[game.result]}</Chip>
        </span>
        <span className="tabular-nums">
          {game.rating}
          {game.ratingChange !== null && (
            <span
              className={cx(
                "ml-1 text-xs",
                game.ratingChange > 0 && "text-win",
                game.ratingChange < 0 && "text-loss",
                game.ratingChange === 0 && "text-muted",
              )}
            >
              {signed(game.ratingChange)}
            </span>
          )}
        </span>
        <span className="hidden truncate text-muted md:block">{game.opening}</span>
        <span className="hidden tabular-nums md:block">{game.accuracy.mine ?? "-"}</span>
        <span className="justify-self-end">
          <Chip tone={tone} data-testid={`status-${game.uuid}`}>
            {status}
          </Chip>
        </span>
      </Link>
    </li>
  );
};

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
      className={cx(buttonClass("ghost"), "mt-4 w-full")}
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
  <label className="flex flex-col gap-1 text-xs text-muted">
    {label}
    <select
      data-testid={`filter-${name}`}
      value={value ?? ""}
      onChange={(event) => onChange(name, event.target.value)}
      className={inputClass}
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
  <div className="mb-4 flex flex-wrap items-end gap-3">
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
    <label className="flex flex-1 flex-col gap-1 text-xs text-muted">
      {t.filterOpponent}
      <input
        data-testid="filter-opponent"
        value={filter.opponent ?? ""}
        placeholder={t.opponentPlaceholder}
        onChange={(event) => onChange("opponent", event.target.value)}
        className={cx(inputClass, "min-w-40")}
      />
    </label>
  </div>
);

const Actions = ({ player }: { player: Player }) => {
  const auto = useAutoSync(player);
  const refresh = useRefresh(player);
  const batch = useAnalyzeLatest(player);
  const syncing = auto.isFetching || refresh.isPending;
  const syncError = refresh.error ?? auto.error;

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex flex-wrap gap-2">
        <Link to={paths.stats(player)} data-testid="stats-link" className={buttonClass()}>
          {t.statsLink}
        </Link>
        <Link
          to={paths.openings(player)}
          data-testid="openings-link"
          className={buttonClass()}
        >
          {t.openingsLink}
        </Link>
        <Link
          to={paths.puzzles(player)}
          data-testid="puzzles-link"
          className={buttonClass()}
        >
          {t.puzzlesLink}
        </Link>
        <Button data-testid="refresh" disabled={syncing} onClick={() => refresh.mutate()}>
          {t.refresh}
        </Button>
        <Button
          variant="primary"
          data-testid="analyze-latest"
          disabled={batch.isPending}
          onClick={() => batch.mutate(BATCH_SIZE)}
        >
          {t.analyzeLatest(BATCH_SIZE)}
        </Button>
      </div>
      <div className="flex flex-wrap justify-end gap-3 text-xs text-muted">
        {syncing && (
          <span data-testid="syncing">{t.syncing(t.siteName[player.site])}</span>
        )}
        {!syncing && syncError && (
          <span role="alert" className="text-loss" data-testid="sync-error">
            {describeError(syncError)}
          </span>
        )}
        {!syncing && !syncError && auto.data && (
          <span data-testid="sync-done">
            {t.syncDone(auto.data.gamesStored, t.siteName[player.site])}
          </span>
        )}
        {batch.data && (
          <span data-testid="batch-queued">{t.batchQueued(batch.data.queued)}</span>
        )}
        {batch.isError && (
          <span role="alert" className="text-loss" data-testid="batch-error">
            {describeError(batch.error)}
          </span>
        )}
      </div>
    </div>
  );
};

const History = ({ player, filter }: { player: Player; filter: GamesFilter }) => {
  const games = useGames(player, filter);
  const rows = games.data?.pages.flatMap((page) => page.games) ?? [];
  const total = games.data?.pages[0]?.total ?? 0;
  const filtered = Object.values(filter).some((value) => value);

  if (games.isPending)
    return (
      <p className="text-sm text-muted" data-testid="loading">
        {t.loading}
      </p>
    );
  if (games.isError)
    return (
      <p role="alert" className="text-sm text-loss">
        {t.loadFailed}
      </p>
    );
  if (rows.length === 0) {
    return (
      <p
        className="rounded-xl border border-dashed border-line p-8 text-center text-sm text-muted"
        data-testid={filtered ? "empty-filtered" : "empty"}
      >
        {filtered ? t.emptyFiltered : t.emptyGames(t.siteName[player.site])}
      </p>
    );
  }
  return (
    <>
      <div className="overflow-hidden rounded-xl border border-line bg-surface">
        <div
          className={cx(ROW, "border-b border-line py-2 text-xs font-medium text-muted")}
          aria-hidden="true"
        >
          <span>{t.colWhen}</span>
          <span>{t.colOpponent}</span>
          <span>{t.colResult}</span>
          <span>{t.colRating}</span>
          <span className="hidden md:block">{t.colOpeningName}</span>
          <span className="hidden md:block">{t.colAccuracy}</span>
          <span className="justify-self-end">{t.colStatus}</span>
        </div>
        <ul className="divide-y divide-line">
          {rows.map((game) => (
            <GameRow key={game.uuid} game={game} player={player} />
          ))}
        </ul>
      </div>
      <p className="mt-3 text-xs text-muted" data-testid="total">
        {t.shownOf(rows.length, total)}
      </p>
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

const PlayerPageFor = ({ player }: { player: Player }) => {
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
    <Shell crumbs={[{ label: player.username }]}>
      <header className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">
          {t.gamesTitle(player.username)}
        </h1>
        <Actions player={player} />
      </header>
      <Filters filter={filter} onChange={change} />
      <History player={player} filter={{ ...filter, opponent }} />
    </Shell>
  );
};

export const PlayerPage = ({ site }: { site: Site }) => {
  const { username } = useParams();
  return username ? (
    <PlayerPageFor key={`${site}/${username}`} player={{ site, username }} />
  ) : null;
};
