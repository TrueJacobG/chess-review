import { useState } from "react";
import type { GameDetail } from "../../shared/api.ts";
import { t } from "../strings.ts";
import { useKeys } from "../useKeys.ts";
import { BoardControls } from "./BoardControls.tsx";
import { BoardPanel } from "./BoardPanel.tsx";
import { EvalGraph } from "./EvalGraph.tsx";
import { MoveList } from "./MoveList.tsx";
import { Progress } from "./Progress.tsx";
import { Card } from "./ui.tsx";

type Props = { detail: GameDetail };

export const PendingView = ({ detail }: Props) => {
  const { line, analysis, game } = detail;
  const [ply, setPly] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const goTo = (target: number) => setPly(Math.min(line.length, Math.max(0, target)));

  useKeys({
    ArrowLeft: () => goTo(ply - 1),
    ArrowRight: () => goTo(ply + 1),
    Home: () => goTo(0),
    End: () => goTo(line.length),
    f: () => setFlipped((current) => !current),
  });

  const base = game.color === "w" ? "white" : "black";
  const orientation = flipped ? (base === "white" ? "black" : "white") : base;
  const fen = ply === 0 ? line[0]?.fenBefore : line[ply - 1]?.fenAfter;
  const whiteWin = analysis?.whiteWins[ply] ?? null;

  return (
    <div
      className="grid items-start gap-6 lg:grid-cols-[minmax(0,600px)_minmax(0,1fr)]"
      data-testid="pending"
    >
      <BoardPanel
        fen={fen}
        orientation={orientation}
        whiteWin={whiteWin}
        scoreText={null}
      >
        <BoardControls
          onStart={() => goTo(0)}
          onPrev={() => goTo(ply - 1)}
          onNext={() => goTo(ply + 1)}
          onEnd={() => goTo(line.length)}
          onFlip={() => setFlipped((current) => !current)}
        />
      </BoardPanel>
      <div className="flex min-w-0 flex-col gap-4">
        {analysis && analysis.state !== "failed" && <Progress analysis={analysis} />}
        {analysis && (
          <EvalGraph
            wins={analysis.whiteWins}
            slots={line.length + 1}
            ply={ply}
            onSelect={goTo}
          />
        )}
        {line.length === 0 && <p>{t.noMoves}</p>}
        <Card className="p-2">
          <MoveList moves={line} ply={ply} onSelect={goTo} />
        </Card>
      </div>
    </div>
  );
};
