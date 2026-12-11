import { type FormEvent, useEffect, useRef, useState } from "react";
import type { ParsedGame } from "../../analysis/parseGame.ts";
import type { Color } from "../../analysis/types.ts";
import type { GameDetail } from "../../shared/api.ts";
import { track } from "../analytics.ts";
import { evaluatePosition } from "../api.ts";
import { Progress } from "../components/Progress.tsx";
import { ReviewView } from "../components/ReviewView.tsx";
import { Button, buttonClass, Card, cx, Shell } from "../components/ui.tsx";
import { EXPLORE_DEPTH } from "../hostedApi.ts";
import { type PasteError, pastedSummary, readPgn, reviewPasted } from "../paste.ts";
import { pgnFileName, pgnHref } from "../pgn.ts";
import { describeError } from "../queries.ts";
import { t } from "../strings.ts";

type Review = NonNullable<GameDetail["review"]>;
type State =
  | { kind: "idle" }
  | { kind: "running"; done: number; total: number; depth: number }
  | { kind: "done"; game: ParsedGame; review: Review }
  | { kind: "failed"; message: string };

const SIDES: Color[] = ["w", "b"];

const PASTE_ERRORS: Record<PasteError, string> = {
  "invalid-pgn": t.errors["urn:chess-review:invalid-pgn"],
  "unsupported-variant": t.unsupportedVariant,
};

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

type FormProps = {
  text: string;
  side: Color;
  running: boolean;
  onText: (text: string) => void;
  onSide: (side: Color) => void;
  onSubmit: (event: FormEvent) => void;
};

const PasteForm = ({ text, side, running, onText, onSide, onSubmit }: FormProps) => (
  <form className="space-y-3" onSubmit={onSubmit}>
    <h1 className="text-2xl font-semibold tracking-tight">{t.pasteTitle}</h1>
    <p className="text-sm text-muted">{t.pasteIntro}</p>
    <textarea
      aria-label={t.pasteLabel}
      data-testid="pgn-input"
      value={text}
      onChange={(event) => onText(event.target.value)}
      placeholder={t.pastePlaceholder}
      spellCheck={false}
      rows={10}
      className={cx(
        "w-full rounded-xl border border-line bg-surface p-3 font-mono text-sm",
        "outline-none focus:border-accent",
      )}
    />
    <div className="flex flex-wrap items-center justify-between gap-3">
      <SidePicker side={side} onPick={onSide} />
      <Button
        type="submit"
        variant="primary"
        data-testid="pgn-analyze"
        disabled={running}
      >
        {t.analyze}
      </Button>
    </div>
  </form>
);

const Result = ({
  game,
  review,
  side,
}: {
  game: ParsedGame;
  review: Review;
  side: Color;
}) => (
  <>
    <header className="flex flex-wrap items-center justify-between gap-4">
      <h1 className="text-2xl font-semibold tracking-tight" data-testid="paste-title">
        {t.pastedVersus(game.headers.White ?? t.white, game.headers.Black ?? t.black)}
      </h1>
      <a
        href={pgnHref(game.headers, review)}
        download={pgnFileName(game.headers)}
        className={buttonClass()}
        data-testid="pgn-download"
      >
        {t.downloadPgn}
      </a>
    </header>
    <ReviewView
      game={pastedSummary(game.headers, side, review.accuracy)}
      review={review}
    />
  </>
);

const useReview = () => {
  const [state, setState] = useState<State>({ kind: "idle" });
  const controller = useRef<AbortController | null>(null);

  useEffect(() => () => controller.current?.abort(), []);

  const run = async (text: string) => {
    const game = readPgn(text);
    if (!game.ok) {
      setState({ kind: "failed", message: PASTE_ERRORS[game.error] });
      return;
    }
    track("paste_review", "paste");
    controller.current?.abort();
    const current = new AbortController();
    controller.current = current;
    const total = game.value.moves.length + 1;
    setState({ kind: "running", done: 0, total, depth: EXPLORE_DEPTH });
    try {
      const review = await reviewPasted(game.value.moves, {
        evaluate: evaluatePosition,
        onProgress: (done, all, depth) =>
          setState({ kind: "running", done, total: all, depth }),
        signal: current.signal,
        analyzedAt: new Date().toISOString(),
      });
      setState({ kind: "done", game: game.value, review });
    } catch (error) {
      if (!current.signal.aborted)
        setState({ kind: "failed", message: describeError(error) });
    }
  };

  return { state, run, reset: () => setState({ kind: "idle" }) };
};

export const PastePage = () => {
  const [text, setText] = useState("");
  const [side, setSide] = useState<Color>("w");
  const { state, run, reset } = useReview();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void run(text);
  };

  return (
    <Shell crumbs={[{ label: t.pasteTitle }]}>
      <div className="space-y-4">
        {state.kind === "done" ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SidePicker side={side} onPick={setSide} />
            <Button data-testid="paste-again" onClick={reset}>
              {t.pasteAgain}
            </Button>
          </div>
        ) : (
          <PasteForm
            text={text}
            side={side}
            running={state.kind === "running"}
            onText={setText}
            onSide={setSide}
            onSubmit={submit}
          />
        )}
        {state.kind === "running" && (
          <Progress
            analysis={{
              state: "running",
              depth: state.depth,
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
