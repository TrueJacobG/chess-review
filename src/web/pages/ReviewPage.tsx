import { Link, useParams } from "react-router";
import { ReviewView } from "../components/ReviewView.tsx";
import { describeError, useAnalyze, useGame } from "../queries.ts";
import { t } from "../strings.ts";

const ReviewPageFor = ({ uuid }: { uuid: string }) => {
  const query = useGame(uuid);
  const analyze = useAnalyze(uuid);

  return (
    <main>
      <Link to="/" data-testid="back">
        {t.back}
      </Link>
      {query.isPending && <p data-testid="loading">{t.loading}</p>}
      {query.isError && <p role="alert">{describeError(query.error)}</p>}
      {query.data && (
        <>
          <h1>
            {query.data.game.opponent} ({query.data.game.opponentRating})
          </h1>
          {query.data.review ? (
            <ReviewView game={query.data.game} review={query.data.review} />
          ) : (
            <section data-testid="unanalyzed">
              <p>{t.notAnalyzedYet}</p>
              <button
                type="button"
                data-testid="analyze"
                disabled={analyze.isPending}
                onClick={() => analyze.mutate()}
              >
                {analyze.isPending ? t.analyzing : t.analyze}
              </button>
              {analyze.isError && (
                <p role="alert" data-testid="analyze-error">
                  {describeError(analyze.error)}
                </p>
              )}
            </section>
          )}
        </>
      )}
    </main>
  );
};

export const ReviewPage = () => {
  const { uuid } = useParams();
  return uuid ? <ReviewPageFor uuid={uuid} /> : null;
};
