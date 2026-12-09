import type { ReactNode } from "react";
import { t } from "../strings.ts";
import { Button } from "./ui.tsx";

type Props = {
  onStart: () => void;
  onPrev: () => void;
  onNext: () => void;
  onEnd: () => void;
  onFlip: () => void;
  children?: ReactNode;
};

export const BoardControls = ({
  onStart,
  onPrev,
  onNext,
  onEnd,
  onFlip,
  children,
}: Props) => (
  <div className="flex flex-wrap items-center gap-1 pl-5">
    <Button
      variant="ghost"
      aria-label={t.startPosition}
      data-testid="start"
      onClick={onStart}
    >
      ⏮
    </Button>
    <Button
      variant="ghost"
      aria-label={t.previousMove}
      data-testid="prev"
      onClick={onPrev}
    >
      ◀
    </Button>
    <Button variant="ghost" aria-label={t.nextMove} data-testid="next" onClick={onNext}>
      ▶
    </Button>
    <Button variant="ghost" aria-label={t.lastMove} data-testid="end" onClick={onEnd}>
      ⏭
    </Button>
    <Button variant="ghost" aria-label={t.flipBoard} data-testid="flip" onClick={onFlip}>
      ⇅
    </Button>
    <div className="ml-auto flex items-center gap-1">{children}</div>
  </div>
);
