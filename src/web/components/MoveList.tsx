import { useEffect, useRef } from "react";
import type { MoveReviewDto } from "../../shared/api.ts";
import { t } from "../strings.ts";
import { cx, TEXT_TONE } from "./ui.tsx";

type ListedMove = Pick<MoveReviewDto, "ply" | "san"> &
  Partial<Pick<MoveReviewDto, "classification">>;

type Props = {
  moves: ListedMove[];
  ply: number;
  onSelect: (ply: number) => void;
};

const MARKS: Partial<Record<NonNullable<ListedMove["classification"]>, string>> = {
  inaccuracy: "?!",
  mistake: "?",
  blunder: "??",
};

type MoveButtonProps = { move: ListedMove; selected: boolean; onSelect: () => void };

const MoveButton = ({ move, selected, onSelect }: MoveButtonProps) => {
  const mark = move.classification ? MARKS[move.classification] : undefined;
  return (
    <button
      type="button"
      className={cx(
        "rounded-md px-2 py-1 text-left text-sm font-medium tabular-nums transition-colors hover:bg-subtle",
        selected && "bg-accent-soft text-accent hover:bg-accent-soft",
        !selected && mark && move.classification && TEXT_TONE[move.classification],
      )}
      data-testid={`move-${move.ply}`}
      aria-current={selected ? "step" : undefined}
      title={move.classification ? t.classification[move.classification] : undefined}
      onClick={onSelect}
    >
      {move.san}
      {mark}
    </button>
  );
};

const keepInView = (list: HTMLElement | null) => {
  const selected = list?.querySelector<HTMLElement>('[aria-current="step"]');
  if (!list || !selected) return;
  const top = selected.offsetTop;
  const bottom = top + selected.offsetHeight;
  if (top < list.scrollTop) list.scrollTop = top;
  else if (bottom > list.scrollTop + list.clientHeight) {
    list.scrollTop = bottom - list.clientHeight;
  }
};

export const MoveList = ({ moves, ply, onSelect }: Props) => {
  const listRef = useRef<HTMLOListElement>(null);
  useEffect(() => {
    if (ply >= 0) keepInView(listRef.current);
  }, [ply]);

  const rows = Array.from({ length: Math.ceil(moves.length / 2) }, (_, index) => ({
    number: index + 1,
    white: moves[index * 2],
    black: moves[index * 2 + 1],
  }));

  return (
    <ol
      ref={listRef}
      className="relative grid max-h-80 grid-cols-[2.5rem_1fr_1fr] content-start gap-x-1 overflow-y-auto"
      aria-label={t.moveList}
    >
      {rows.map(({ number, white, black }) => (
        <li key={number} className="contents">
          <span className="py-1 text-right text-sm tabular-nums text-muted">
            {number}.
          </span>
          {white ? (
            <MoveButton
              move={white}
              selected={white.ply === ply}
              onSelect={() => onSelect(white.ply)}
            />
          ) : (
            <span />
          )}
          {black ? (
            <MoveButton
              move={black}
              selected={black.ply === ply}
              onSelect={() => onSelect(black.ply)}
            />
          ) : (
            <span />
          )}
        </li>
      ))}
    </ol>
  );
};
