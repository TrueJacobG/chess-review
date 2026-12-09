import { useState } from "react";
import { Chessboard } from "react-chessboard";
import type { GameDetail } from "../../shared/api.ts";
import { t } from "../strings.ts";
import { usePlyKeys } from "../usePlyKeys.ts";
import { EvalGraph } from "./EvalGraph.tsx";
import { MoveList } from "./MoveList.tsx";
import { Progress } from "./Progress.tsx";

type Props = { detail: GameDetail };

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR";
const boardPart = (fen: string | undefined) => fen?.split(" ")[0] ?? START;

export const PendingView = ({ detail }: Props) => {
  const { line, analysis, game } = detail;
  const [ply, setPly] = useState(0);
  usePlyKeys(line.length, setPly);
  const fen = ply === 0 ? line[0]?.fenBefore : line[ply - 1]?.fenAfter;

  return (
    <div className="review" data-testid="pending">
      <div className="board" data-testid="board">
        <Chessboard
          options={{
            position: boardPart(fen),
            boardOrientation: game.color === "w" ? "white" : "black",
            allowDragging: false,
            allowDrawingArrows: false,
            id: "pending-board",
          }}
        />
      </div>
      <div className="side">
        {analysis && <Progress analysis={analysis} />}
        {analysis && (
          <EvalGraph
            wins={analysis.whiteWins}
            slots={line.length + 1}
            ply={ply}
            onSelect={setPly}
          />
        )}
        {line.length === 0 && <p>{t.noMoves}</p>}
        <MoveList moves={line} ply={ply} onSelect={setPly} />
      </div>
    </div>
  );
};
