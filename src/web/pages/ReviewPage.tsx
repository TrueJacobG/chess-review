import { useEffect, useRef } from "react";
import { useParams } from "react-router";
import type { GameDetail } from "../../shared/api.ts";
import type { Player, Site } from "../../shared/player.ts";
import { PendingView } from "../components/PendingView.tsx";
import { Progress } from "../components/Progress.tsx";
import { ReviewView } from "../components/ReviewView.tsx";
import { Button, buttonClass, Card, Chip, Shell } from "../components/ui.tsx";
import { paths } from "../paths.ts";
import { pgnHref, storedHeaders } from "../pgn.ts";
import { describeError, isAnalyzing, useAnalyze, useGame } from "../queries.ts";
import { t } from "../strings.ts";

type Analyze = ReturnType<typeof useAnalyze>;

const needsQuickAnalysis = (detail: GameDetail | undefined) =>
  detail !== undefined && detail.review === null && detail.analysis === null;

const Failure = ({ detail, analyze }: { detail: GameDetail; analyze: Analyze }) => {
  const error = detail.analysis?.error ?? null;
  const failed = analyze.error ?? (error ? new Error(error) : null);
  if (!failed) return null;
  return (
    <Card className="mb-6 flex flex-wrap items-center justify-between gap-3 border-loss/40">
      <p role="alert" className="text-sm text-loss" data-testid="analyze-error">
        {describeError(failed)}
      </p>
      <Button
        data-testid="retry"
        disabled={analyze.isPending}
        onClick={() => analyze.mutate(detail.review !== null)}
      >
        {t.retry}
      </Button>
    </Card>
  );
};

const Deeper = ({ detail, analyze }: { detail: GameDetail; analyze: Analyze }) => {
  const { review, depths } = detail;
  if (!review || review.depth >= depths.deep || isAnalyzing(detail)) return null;
  return (
    <Button
      data-testid="analyze-deeper"
      disabled={analyze.isPending}
      onClick={() => analyze.mutate(true)}
    >
      {t.analyzeDeeper(depths.deep)}
    </Button>
  );
};

const ReviewPageFor = ({ player, uuid }: { player: Player; uuid: string }) => {
  const query = useGame(player, uuid);
  const analyze = useAnalyze(player, uuid);
  const started = useRef(false);
  const detail = query.data;
  const startQuick = needsQuickAnalysis(detail);
  const { mutate } = analyze;

  useEffect(() => {
    if (!startQuick || started.current) return;
    started.current = true;
    mutate(false);
  }, [startQuick, mutate]);

  const game = detail?.game;
  return (
    <Shell
      crumbs={[
        { label: player.username, to: paths.player(player) },
        { label: game ? t.versus(game.opponent) : t.loading },
      ]}
    >
      {query.isPending && (
        <p className="text-muted" data-testid="loading">
          {t.loading}
        </p>
      )}
      {query.isError && (
        <p role="alert" className="text-loss">
          {describeError(query.error)}
        </p>
      )}
      {detail && game && (
        <>
          <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">
                {t.versus(`${game.opponent} (${game.opponentRating})`)}
              </h1>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted">
                <Chip tone={game.result}>{t.results[game.result]}</Chip>
                <span>{game.color === "w" ? t.white : t.black}</span>
                <span>·</span>
                <span>{game.playedAt.slice(0, 10)}</span>
                <span>·</span>
                <a
                  href={game.url}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-fg"
                  data-testid="site-link"
                >
                  {t.openOn(t.siteName[player.site])}
                </a>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {detail.review && (
                <a
                  href={pgnHref(storedHeaders(player, game), detail.review)}
                  download={`${game.uuid}.pgn`}
                  className={buttonClass()}
                  data-testid="pgn-download"
                >
                  {t.downloadPgn}
                </a>
              )}
              <Deeper detail={detail} analyze={analyze} />
            </div>
          </header>
          <Failure detail={detail} analyze={analyze} />
          {detail.review ? (
            <div className="space-y-4">
              {detail.analysis && isAnalyzing(detail) && (
                <Progress analysis={detail.analysis} />
              )}
              <ReviewView game={game} review={detail.review} />
            </div>
          ) : (
            <PendingView detail={detail} />
          )}
        </>
      )}
    </Shell>
  );
};

export const ReviewPage = ({ site }: { site: Site }) => {
  const { username, uuid } = useParams();
  return username && uuid ? (
    <ReviewPageFor
      key={`${site}/${username}/${uuid}`}
      player={{ site, username }}
      uuid={uuid}
    />
  ) : null;
};
