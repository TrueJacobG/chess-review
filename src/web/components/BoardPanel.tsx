import type { ReactNode } from "react";
import { Chessboard } from "react-chessboard";

export type Arrow = { startSquare: string; endSquare: string; color: string };

type Props = {
  fen: string | undefined;
  arrows?: Arrow[];
  orientation: "white" | "black";
  whiteWin: number | null;
  scoreText: string | null;
  movable?: "w" | "b" | null;
  onMove?: (uci: string) => boolean;
  children?: ReactNode;
};

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR";
const boardPart = (fen: string | undefined) => fen?.split(" ")[0] ?? START;

const EvalBar = ({ whiteWin, orientation }: Pick<Props, "whiteWin" | "orientation">) => {
  const white = whiteWin ?? 50;
  const whiteOnBottom = orientation === "white";
  return (
    <div
      className={`relative w-3 shrink-0 overflow-hidden rounded-md bg-zinc-800 ${whiteOnBottom ? "" : "rotate-180"}`}
      data-testid="eval-bar"
      data-white-win={Math.round(white)}
      aria-hidden="true"
    >
      <div
        className="absolute inset-x-0 bottom-0 bg-zinc-100 transition-[height] duration-300 ease-out"
        style={{ height: `${white}%` }}
      />
    </div>
  );
};

export const BoardPanel = ({
  fen,
  arrows = [],
  orientation,
  whiteWin,
  scoreText,
  movable = null,
  onMove,
  children,
}: Props) => (
  <div className="flex w-full max-w-[600px] flex-col gap-3">
    <div className="flex gap-2">
      <EvalBar whiteWin={whiteWin} orientation={orientation} />
      <div
        className="min-w-0 flex-1 overflow-hidden rounded-lg shadow-sm"
        data-testid="board"
      >
        <Chessboard
          options={{
            position: boardPart(fen),
            arrows,
            boardOrientation: orientation,
            allowDragging: movable !== null && onMove !== undefined,
            canDragPiece: ({ piece }) => piece.pieceType.startsWith(movable ?? "-"),
            onPieceDrop: ({ sourceSquare, targetSquare }) =>
              targetSquare !== null &&
              targetSquare !== sourceSquare &&
              (onMove?.(`${sourceSquare}${targetSquare}`) ?? false),
            allowDrawingArrows: false,
            animationDurationInMs: 150,
            darkSquareStyle: { backgroundColor: "#7c8796" },
            lightSquareStyle: { backgroundColor: "#e3e6ea" },
            id: "review-board",
          }}
        />
      </div>
    </div>
    {scoreText !== null && (
      <p className="pl-5 text-xs tabular-nums text-muted" data-testid="eval-score">
        {scoreText}
      </p>
    )}
    {children}
  </div>
);
