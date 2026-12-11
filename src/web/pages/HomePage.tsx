import { type FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router";
import type { RecentPlayers } from "../../shared/api.ts";
import {
  DEFAULT_SITE,
  parsePlayer,
  playerKey,
  type Site,
  siteSchema,
} from "../../shared/player.ts";
import { Button, Shell } from "../components/ui.tsx";
import { paths } from "../paths.ts";
import { useRecentPlayers } from "../queries.ts";
import { t } from "../strings.ts";

type Player = RecentPlayers["players"][number];

const Initial = ({ name }: { name: string }) => (
  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-sm font-semibold uppercase text-accent">
    {name.slice(0, 1)}
  </span>
);

const RecentList = ({ players, filter }: { players: Player[]; filter: string }) => {
  const needle = filter.trim().toLowerCase();
  const shown = players.filter((player) =>
    player.username.toLowerCase().includes(needle),
  );
  if (players.length === 0)
    return (
      <p className="text-sm text-muted" data-testid="no-recent">
        {t.noRecent}
      </p>
    );
  if (shown.length === 0)
    return (
      <p className="text-sm text-muted" data-testid="no-recent-match">
        {t.noRecentMatch}
      </p>
    );
  return (
    <ul
      className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface"
      data-testid="recent-players"
    >
      {shown.map((player) => (
        <li key={playerKey(player)}>
          <Link
            to={paths.player(player)}
            data-testid={`recent-${player.site}-${player.username}`}
            className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-subtle"
          >
            <Initial name={player.username} />
            <span className="flex-1 font-medium">{player.username}</span>
            <span className="text-sm text-muted">{t.siteName[player.site]}</span>
            <span className="text-sm tabular-nums text-muted">
              {t.gameCount(player.games)}
            </span>
            <span aria-hidden="true" className="text-muted">
              →
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
};

const SitePicker = ({ site, onPick }: { site: Site; onPick: (site: Site) => void }) => (
  <fieldset
    aria-label={t.siteLabel}
    className="mt-6 flex items-center gap-2 border-0 p-0 text-sm text-muted"
  >
    <span aria-hidden="true">{t.siteLabel}</span>
    {siteSchema.options.map((option) => (
      <Button
        key={option}
        data-testid={`site-${option}`}
        aria-pressed={site === option}
        variant={site === option ? "primary" : "default"}
        onClick={() => onPick(option)}
      >
        {t.siteName[option]}
      </Button>
    ))}
  </fieldset>
);

export const HomePage = () => {
  const [site, setSite] = useState<Site>(DEFAULT_SITE);
  const [value, setValue] = useState("");
  const [invalid, setInvalid] = useState(false);
  const navigate = useNavigate();
  const recent = useRecentPlayers();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const player = parsePlayer(value, site);
    setInvalid(player === null);
    if (player) navigate(paths.player(player));
  };

  return (
    <Shell>
      <div className="mx-auto max-w-xl pt-10 sm:pt-20">
        <h1 className="text-3xl font-semibold tracking-tight text-balance">
          {t.homeTitle}
        </h1>
        <p className="mt-2 text-muted">{t.homeIntro}</p>
        <SitePicker site={site} onPick={setSite} />
        <form
          className="mt-3 flex items-center gap-2 rounded-xl border border-line bg-surface p-1.5 shadow-sm focus-within:border-accent"
          onSubmit={submit}
        >
          <input
            aria-label={t.searchLabel(t.siteName[site])}
            placeholder={t.searchPlaceholder}
            data-testid="player-search"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            type="search"
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className="h-10 flex-1 bg-transparent px-3 text-base outline-none placeholder:text-muted [&::-webkit-search-cancel-button]:appearance-none"
            // biome-ignore lint/a11y/noAutofocus: the search box is the whole page
            autoFocus
          />
          <Button type="submit" variant="primary" data-testid="open-player">
            {t.open}
          </Button>
        </form>
        {invalid && (
          <p
            role="alert"
            className="mt-2 text-sm text-loss"
            data-testid="invalid-username"
          >
            {t.invalidUsername(t.siteName[site])}
          </p>
        )}
        <Link
          to={paths.paste}
          className="mt-3 inline-block text-sm text-muted hover:text-fg"
          data-testid="paste-link"
        >
          {t.pasteLink}
        </Link>
        <h2 className="mt-12 mb-3 text-xs font-medium tracking-wide text-muted uppercase">
          {t.recentTitle}
        </h2>
        {recent.isPending && (
          <p className="text-sm text-muted" data-testid="loading">
            {t.loading}
          </p>
        )}
        {recent.isError && (
          <p role="alert" className="text-sm text-loss">
            {t.loadFailed}
          </p>
        )}
        {recent.data && <RecentList players={recent.data.players} filter={value} />}
        <ul className="mt-14 grid gap-3 sm:grid-cols-3">
          {t.homeFeatures.map((feature) => (
            <li
              key={feature.title}
              className="rounded-xl border border-line bg-surface p-4"
              data-testid="home-feature"
            >
              <h3 className="text-sm font-semibold">{feature.title}</h3>
              <p className="mt-1 text-sm text-muted">{feature.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </Shell>
  );
};
