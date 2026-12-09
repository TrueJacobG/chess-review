import { useEffect, useState } from "react";
import { Chessboard } from "react-chessboard";
import type { GameDetail } from "../../shared/api.ts";
import { squaresOf } from "../chess.ts";
import { t } from "../strings.ts";
import { EvalGraph } from "./EvalGraph.tsx";
import { MoveInsight } from "./MoveInsight.tsx";
import { MoveList } from "./MoveList.tsx";

type Props = { game: GameDetail["game"]; review: NonNullable<GameDetail["review"]> };

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR";
const PLAYED_COLOR = "#4f8cff";
const BEST_COLOR = "#2e9d4f";

const boardPart = (fen: string) => fen.split(" ")[0] ?? START;

export const ReviewView = ({ game, review }: Props) => {
  const { moves } = review;
  const [ply, setPly] = useState(0);
  const [bestPly, setBestPly] = useState<number | null>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft") setPly((current) => Math.max(0, current - 1));
      if (event.key === "ArrowRight")
        setPly((current) => Math.min(moves.length, current + 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [moves.length]);

  const move = moves[ply - 1];
  const showBest = move !== undefined && bestPly === ply && move.bestUci !== null;
  const fen = showBest ? move.fenBefore : (move?.fenAfter ?? moves[0]?.fenBefore);
  const arrowUci = showBest ? move.bestUci : move?.uci;
  const arrows =
    arrowUci && move
      ? [
          {
            startSquare: squaresOf(arrowUci).from,
            endSquare: squaresOf(arrowUci).to,
            color: showBest ? BEST_COLOR : PLAYED_COLOR,
          },
        ]
      : [];

  const mistakes = moves.filter(
    (candidate) =>
      candidate.color === game.color &&
      (candidate.classification === "mistake" || candidate.classification === "blunder"),
  );
  const nextMistake = mistakes.find((candidate) => candidate.ply > ply) ?? mistakes[0];

  return (
    <div className="review">
      <div className="board" data-testid="board">
        <Chessboard
          options={{
            position: boardPart(fen ?? START),
            arrows,
            boardOrientation: game.color === "w" ? "white" : "black",
            allowDragging: false,
            allowDrawingArrows: false,
            id: "review-board",
          }}
        />
        <div className="board-controls">
          <button type="button" data-testid="start" onClick={() => setPly(0)}>
            {t.startPosition}
          </button>
          {nextMistake ? (
            <button
              type="button"
              data-testid="next-mistake"
              onClick={() => setPly(nextMistake.ply)}
            >
              {t.nextMistake}
            </button>
          ) : (
            <span data-testid="no-mistakes">{t.noMistakes}</span>
          )}
        </div>
      </div>
      <div className="side">
        <dl className="stats">
          <dt>{t.accuracyYou}</dt>
          <dd data-testid="accuracy-mine">{game.accuracy.mine ?? "-"}</dd>
          <dt>{t.accuracyOpponent}</dt>
          <dd data-testid="accuracy-theirs">{game.accuracy.theirs ?? "-"}</dd>
        </dl>
        <p className="muted">{t.engineInfo(review.engine, review.depth)}</p>
        <EvalGraph moves={moves} ply={ply} onSelect={setPly} />
        {move && (
          <MoveInsight
            move={move}
            showBest={showBest}
            onToggleBest={() => setBestPly(showBest ? null : ply)}
          />
        )}
        <MoveList moves={moves} ply={ply} onSelect={setPly} />
      </div>
    </div>
  );
};
