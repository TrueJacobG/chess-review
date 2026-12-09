import { Link } from "react-router";
import type { GameSummary } from "../../shared/api.ts";
import { describeError, useGames, useSync } from "../queries.ts";
import { t } from "../strings.ts";

const RESULTS = { win: t.win, loss: t.loss, draw: t.draw };

const accuracyText = (game: GameSummary) =>
  game.accuracy.mine === null ? "-" : String(game.accuracy.mine);

const GameRow = ({ game }: { game: GameSummary }) => (
  <tr data-testid={`game-${game.uuid}`}>
    <td>
      <Link to={`/games/${game.uuid}`} data-testid={`open-${game.uuid}`}>
        {game.playedAt.slice(0, 10)}
      </Link>
    </td>
    <td>
      {game.opponent} ({game.opponentRating})
    </td>
    <td>{game.color === "w" ? t.white : t.black}</td>
    <td className={`result-${game.result}`}>{RESULTS[game.result]}</td>
    <td>{accuracyText(game)}</td>
    <td>{game.analyzed ? t.analyzed : t.notAnalyzed}</td>
  </tr>
);

export const GamesPage = () => {
  const games = useGames();
  const sync = useSync();

  return (
    <main>
      <header className="page-header">
        <h1>{games.data ? t.gamesTitle(games.data.username) : t.appName}</h1>
        <Link to="/stats" data-testid="stats-link">
          {t.statsLink}
        </Link>
        <button
          type="button"
          data-testid="sync"
          disabled={sync.isPending}
          onClick={() => sync.mutate()}
        >
          {sync.isPending ? t.syncing : t.sync}
        </button>
      </header>
      {sync.isSuccess && (
        <p data-testid="sync-done">{t.syncDone(sync.data.gamesStored)}</p>
      )}
      {sync.isError && (
        <p role="alert" data-testid="sync-error">
          {describeError(sync.error)}
        </p>
      )}
      {games.isPending && <p data-testid="loading">{t.loading}</p>}
      {games.isError && <p role="alert">{t.loadFailed}</p>}
      {games.data && games.data.games.length === 0 && (
        <p data-testid="empty">{t.emptyGames}</p>
      )}
      {games.data && games.data.games.length > 0 && (
        <table className="games">
          <thead>
            <tr>
              <th scope="col">{t.colWhen}</th>
              <th scope="col">{t.colOpponent}</th>
              <th scope="col">{t.colColor}</th>
              <th scope="col">{t.colResult}</th>
              <th scope="col">{t.colAccuracy}</th>
              <th scope="col">{t.colStatus}</th>
            </tr>
          </thead>
          <tbody>
            {games.data.games.map((game) => (
              <GameRow key={game.uuid} game={game} />
            ))}
          </tbody>
        </table>
      )}
    </main>
  );
};
