import { useEffect, useRef } from "react";
import { Link, useParams } from "react-router";
import type { GameDetail } from "../../shared/api.ts";
import { PendingView } from "../components/PendingView.tsx";
import { Progress } from "../components/Progress.tsx";
import { ReviewView } from "../components/ReviewView.tsx";
import { paths } from "../paths.ts";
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
    <div className="failure">
      <p role="alert" data-testid="analyze-error">
        {describeError(failed)}
      </p>
      <button
        type="button"
        data-testid="retry"
        disabled={analyze.isPending}
        onClick={() => analyze.mutate(detail.review !== null)}
      >
        {t.retry}
      </button>
    </div>
  );
};

const Deeper = ({ detail, analyze }: { detail: GameDetail; analyze: Analyze }) => {
  const { review, depths } = detail;
  if (!review || review.depth >= depths.deep || isAnalyzing(detail)) return null;
  return (
    <button
      type="button"
      data-testid="analyze-deeper"
      disabled={analyze.isPending}
      onClick={() => analyze.mutate(true)}
    >
      {t.analyzeDeeper(depths.deep)}
    </button>
  );
};

const ReviewPageFor = ({ username, uuid }: { username: string; uuid: string }) => {
  const query = useGame(username, uuid);
  const analyze = useAnalyze(username, uuid);
  const started = useRef(false);
  const detail = query.data;
  const startQuick = needsQuickAnalysis(detail);
  const { mutate } = analyze;

  useEffect(() => {
    if (!startQuick || started.current) return;
    started.current = true;
    mutate(false);
  }, [startQuick, mutate]);

  return (
    <main>
      <Link to={paths.player(username)} data-testid="back">
        {t.back}
      </Link>
      {query.isPending && <p data-testid="loading">{t.loading}</p>}
      {query.isError && <p role="alert">{describeError(query.error)}</p>}
      {detail && (
        <>
          <header className="page-header">
            <h1>
              {detail.game.opponent} ({detail.game.opponentRating})
            </h1>
            <Deeper detail={detail} analyze={analyze} />
          </header>
          <Failure detail={detail} analyze={analyze} />
          {detail.review ? (
            <>
              {detail.analysis && isAnalyzing(detail) && (
                <Progress analysis={detail.analysis} />
              )}
              <ReviewView game={detail.game} review={detail.review} />
            </>
          ) : (
            <PendingView detail={detail} />
          )}
        </>
      )}
    </main>
  );
};

export const ReviewPage = () => {
  const { username, uuid } = useParams();
  return username && uuid ? (
    <ReviewPageFor key={`${username}/${uuid}`} username={username} uuid={uuid} />
  ) : null;
};
