import type { Color } from "chess.js";
import { useParams, useSearchParams } from "react-router";
import { type OpeningMove, openingsQuerySchema } from "../../shared/api.ts";
import type { Player, Site } from "../../shared/player.ts";
import { fenAfterSan } from "../chess.ts";
import { BoardPanel } from "../components/BoardPanel.tsx";
import { Button, Card, Shell } from "../components/ui.tsx";
import { paths } from "../paths.ts";
import { useOpenings } from "../queries.ts";
import { t } from "../strings.ts";

const COLORS: Color[] = ["w", "b"];

const percent = (part: number, whole: number) => `${(part / whole) * 100}%`;

const ScoreBar = ({ move }: { move: OpeningMove }) => (
  <div
    className="flex h-2 w-full overflow-hidden rounded-full bg-subtle"
    aria-hidden="true"
  >
    <div className="bg-win" style={{ width: percent(move.wins, move.games) }} />
    <div className="bg-draw" style={{ width: percent(move.draws, move.games) }} />
    <div className="bg-loss" style={{ width: percent(move.losses, move.games) }} />
  </div>
);

const MoveRow = ({ move, onPick }: { move: OpeningMove; onPick: () => void }) => (
  <li>
    <button
      type="button"
      onClick={onPick}
      data-testid={`opening-move-${move.san}`}
      className="grid w-full grid-cols-[4rem_3rem_1fr] items-center gap-3 rounded-lg px-2 py-2 text-left text-sm hover:bg-subtle"
    >
      <span className="font-semibold">{move.san}</span>
      <span className="text-muted">{move.games}</span>
      <span className="space-y-1">
        <ScoreBar move={move} />
        <span className="block text-xs text-muted">
          {t.openingScore(move.wins, move.draws, move.losses)}
        </span>
      </span>
    </button>
  </li>
);

const START = { color: "w", moves: [] } satisfies { color: Color; moves: string[] };

const readPath = (params: URLSearchParams) => {
  const parsed = openingsQuerySchema.safeParse(Object.fromEntries(params));
  return parsed.success ? parsed.data : START;
};

const OpeningsPageFor = ({ player }: { player: Player }) => {
  const [params, setParams] = useSearchParams();
  const { color, moves } = readPath(params);
  const query = useOpenings(player, color, moves);
  const go = (nextColor: Color, nextMoves: string[]) =>
    setParams({ color: nextColor, moves: nextMoves.join(",") });

  return (
    <Shell
      crumbs={[
        { label: player.username, to: paths.player(player) },
        { label: t.openingsLink },
      ]}
    >
      <h1 className="text-2xl font-semibold tracking-tight">
        {t.openingTreeTitle(player.username)}
      </h1>
      <p className="mt-1 mb-6 text-muted">{t.openingsIntro}</p>
      <div className="mb-4 flex flex-wrap gap-2">
        {COLORS.map((option) => (
          <Button
            key={option}
            variant={option === color ? "primary" : "default"}
            aria-pressed={option === color}
            data-testid={`openings-${option}`}
            onClick={() => go(option, [])}
          >
            {t.asColor[option]}
          </Button>
        ))}
      </div>
      <div className="flex flex-col gap-6 lg:flex-row">
        <BoardPanel
          fen={fenAfterSan(moves)}
          orientation={color === "w" ? "white" : "black"}
          whiteWin={null}
          scoreText={null}
        />
        <Card className="h-fit flex-1 space-y-3">
          <nav className="flex flex-wrap gap-1 text-sm" data-testid="opening-path">
            <Button
              variant="ghost"
              onClick={() => go(color, [])}
              data-testid="opening-start"
            >
              {t.openingStart}
            </Button>
            {moves.map((san, index) => (
              <Button
                key={moves.slice(0, index + 1).join(",")}
                variant="ghost"
                onClick={() => go(color, moves.slice(0, index + 1))}
              >
                {san}
              </Button>
            ))}
          </nav>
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
          {query.data && (
            <>
              <p className="text-sm text-muted" data-testid="opening-games">
                {t.openingGames(query.data.games)}
              </p>
              {query.data.moves.length === 0 ? (
                <p className="text-sm text-muted" data-testid="no-openings">
                  {query.data.games === 0 ? t.noOpenings : t.openingEnds}
                </p>
              ) : (
                <ul>
                  {query.data.moves.map((move) => (
                    <MoveRow
                      key={move.san}
                      move={move}
                      onPick={() => go(color, [...moves, move.san])}
                    />
                  ))}
                </ul>
              )}
            </>
          )}
        </Card>
      </div>
    </Shell>
  );
};

export const OpeningsPage = ({ site }: { site: Site }) => {
  const { username } = useParams();
  return username ? (
    <OpeningsPageFor key={`${site}/${username}`} player={{ site, username }} />
  ) : null;
};
