import type { MoveReviewDto } from "../../shared/api.ts";
import { t } from "../strings.ts";

type ListedMove = Pick<MoveReviewDto, "ply" | "san"> &
  Partial<Pick<MoveReviewDto, "classification">>;

type Props = {
  moves: ListedMove[];
  ply: number;
  onSelect: (ply: number) => void;
};

const MARKS = { inaccuracy: "?!", mistake: "?", blunder: "??" };

const markOf = (move: ListedMove): string => {
  if (move.classification === "inaccuracy") return MARKS.inaccuracy;
  if (move.classification === "mistake") return MARKS.mistake;
  if (move.classification === "blunder") return MARKS.blunder;
  return "";
};

type MoveButtonProps = { move: ListedMove; selected: boolean; onSelect: () => void };

const MoveButton = ({ move, selected, onSelect }: MoveButtonProps) => (
  <button
    type="button"
    className={`move cls-${move.classification ?? "pending"}`}
    data-testid={`move-${move.ply}`}
    aria-current={selected ? "step" : undefined}
    title={move.classification ? t.classification[move.classification] : undefined}
    onClick={onSelect}
  >
    {move.san}
    {markOf(move)}
  </button>
);

export const MoveList = ({ moves, ply, onSelect }: Props) => {
  const rows = Array.from({ length: Math.ceil(moves.length / 2) }, (_, index) => ({
    number: index + 1,
    white: moves[index * 2],
    black: moves[index * 2 + 1],
  }));

  return (
    <ol className="move-list" aria-label={t.moveList}>
      {rows.map(({ number, white, black }) => (
        <li key={number}>
          <span className="move-number">{number}.</span>
          {white && (
            <MoveButton
              move={white}
              selected={white.ply === ply}
              onSelect={() => onSelect(white.ply)}
            />
          )}
          {black && (
            <MoveButton
              move={black}
              selected={black.ply === ply}
              onSelect={() => onSelect(black.ply)}
            />
          )}
        </li>
      ))}
    </ol>
  );
};
