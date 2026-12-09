import { type FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router";
import type { RecentPlayers } from "../../shared/api.ts";
import { parseUsername } from "../../shared/username.ts";
import { paths } from "../paths.ts";
import { useRecentPlayers } from "../queries.ts";
import { t } from "../strings.ts";

type Player = RecentPlayers["players"][number];

const RecentList = ({ players, filter }: { players: Player[]; filter: string }) => {
  const needle = filter.trim().toLowerCase();
  const shown = players.filter((player) =>
    player.username.toLowerCase().includes(needle),
  );
  if (players.length === 0) return <p data-testid="no-recent">{t.noRecent}</p>;
  if (shown.length === 0) return <p data-testid="no-recent-match">{t.noRecentMatch}</p>;
  return (
    <ul className="recent" data-testid="recent-players">
      {shown.map((player) => (
        <li key={player.username}>
          <Link
            to={paths.player(player.username)}
            data-testid={`recent-${player.username}`}
          >
            <span>{player.username}</span>
            <span className="muted">{t.gameCount(player.games)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
};

export const HomePage = () => {
  const [value, setValue] = useState("");
  const [invalid, setInvalid] = useState(false);
  const navigate = useNavigate();
  const recent = useRecentPlayers();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const username = parseUsername(value);
    setInvalid(username === null);
    if (username) navigate(paths.player(username));
  };

  return (
    <main className="home">
      <h1>{t.homeTitle}</h1>
      <p className="muted">{t.homeIntro}</p>
      <form className="search" onSubmit={submit}>
        <input
          aria-label={t.searchLabel}
          placeholder={t.searchPlaceholder}
          data-testid="player-search"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          autoComplete="off"
          spellCheck={false}
          // biome-ignore lint/a11y/noAutofocus: the search box is the whole page
          autoFocus
        />
        <button type="submit" data-testid="open-player">
          {t.open}
        </button>
      </form>
      {invalid && (
        <p role="alert" data-testid="invalid-username">
          {t.invalidUsername}
        </p>
      )}
      <h2>{t.recentTitle}</h2>
      {recent.isPending && <p data-testid="loading">{t.loading}</p>}
      {recent.isError && <p role="alert">{t.loadFailed}</p>}
      {recent.data && <RecentList players={recent.data.players} filter={value} />}
    </main>
  );
};
