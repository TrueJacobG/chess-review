import { type FormEvent, useEffect, useRef, useState } from "react";
import type { ParsedGame } from "../../analysis/parseGame.ts";
import type { Color } from "../../analysis/types.ts";
import type { GameDetail } from "../../shared/api.ts";
import { evaluatePosition } from "../api.ts";
import { Progress } from "../components/Progress.tsx";
import { ReviewView } from "../components/ReviewView.tsx";
import { Button, Card, cx, Shell } from "../components/ui.tsx";
import { pastedSummary, readPgn, reviewPasted } from "../paste.ts";
import { describeError } from "../queries.ts";
import { t } from "../strings.ts";

type Review = NonNullable<GameDetail["review"]>;
type State =
  | { kind: "idle" }
  | { kind: "running"; done: number; total: number }
  | { kind: "done"; game: ParsedGame; review: Review }
  | { kind: "failed"; message: string };

const DEPTH = 14;
const SIDES: Color[] = ["w", "b"];

const SidePicker = ({ side, onPick }: { side: Color; onPick: (side: Color) => void }) => (
  <div className="flex items-center gap-2 text-sm text-muted">
    {t.youPlayed}
    {SIDES.map((color) => (
      <Button
        key={color}
        data-testid={`side-${color}`}
        aria-pressed={side === color}
        variant={side === color ? "primary" : "default"}
        onClick={() => onPick(color)}
      >
        {color === "w" ? t.white : t.black}
      </Button>
    ))}
  </div>
);

const Result = ({
  game,
  review,
  side,
}: {
  game: ParsedGame;
  review: Review;
  side: Color;
}) => {
  const { headers } = game;
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight" data-testid="paste-title">
        {t.pastedVersus(headers.White ?? t.white, headers.Black ?? t.black)}
      </h1>
      <ReviewView game={pastedSummary(headers, side, review.accuracy)} review={review} />
    </>
  );
};

export const PastePage = () => {
  const [text, setText] = useState("");
  const [side, setSide] = useState<Color>("w");
  const [state, setState] = useState<State>({ kind: "idle" });
  const controller = useRef<AbortController | null>(null);

  useEffect(() => () => controller.current?.abort(), []);

  const analyze = async (event: FormEvent) => {
    event.preventDefault();
    const game = readPgn(text);
    if (!game.ok) {
      setState({ kind: "failed", message: t.errors["urn:chess-review:invalid-pgn"] });
      return;
    }
    controller.current?.abort();
    const current = new AbortController();
    controller.current = current;
    setState({ kind: "running", done: 0, total: game.value.moves.length + 1 });
    try {
      const review = await reviewPasted(game.value.moves, {
        evaluate: evaluatePosition,
        onProgress: (done, total) => setState({ kind: "running", done, total }),
        signal: current.signal,
        analyzedAt: new Date().toISOString(),
      });
      setState({ kind: "done", game: game.value, review });
    } catch (error) {
      if (!current.signal.aborted)
        setState({ kind: "failed", message: describeError(error) });
    }
  };

  return (
    <Shell crumbs={[{ label: t.pasteTitle }]}>
      <div className="space-y-4">
        {state.kind === "done" ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SidePicker side={side} onPick={setSide} />
            <Button data-testid="paste-again" onClick={() => setState({ kind: "idle" })}>
              {t.pasteAgain}
            </Button>
          </div>
        ) : (
          <form className="space-y-3" onSubmit={analyze}>
            <h1 className="text-2xl font-semibold tracking-tight">{t.pasteTitle}</h1>
            <p className="text-sm text-muted">{t.pasteIntro}</p>
            <textarea
              aria-label={t.pasteLabel}
              data-testid="pgn-input"
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder={t.pastePlaceholder}
              spellCheck={false}
              rows={10}
              className={cx(
                "w-full rounded-xl border border-line bg-surface p-3 font-mono text-sm",
                "outline-none focus:border-accent",
              )}
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <SidePicker side={side} onPick={setSide} />
              <Button
                type="submit"
                variant="primary"
                data-testid="pgn-analyze"
                disabled={state.kind === "running"}
              >
                {t.analyze}
              </Button>
            </div>
          </form>
        )}
        {state.kind === "running" && (
          <Progress
            analysis={{
              state: "running",
              depth: DEPTH,
              done: state.done,
              total: state.total,
              whiteWins: [],
              error: null,
            }}
          />
        )}
        {state.kind === "failed" && (
          <Card className="border-loss/40">
            <p role="alert" className="text-sm text-loss" data-testid="paste-error">
              {state.message}
            </p>
          </Card>
        )}
        {state.kind === "done" && (
          <Result game={state.game} review={state.review} side={side} />
        )}
      </div>
    </Shell>
  );
};
