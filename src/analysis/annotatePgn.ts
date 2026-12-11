import { Chess } from "chess.js";
import type { Score } from "../engine/types.ts";
import type { MoveReview } from "./types.ts";

type Annotated = Pick<
  MoveReview,
  | "color"
  | "san"
  | "fenBefore"
  | "clockSeconds"
  | "scoreAfter"
  | "bestPv"
  | "classification"
>;

export type AnnotateInput = {
  headers: Record<string, string>;
  engine: string;
  depth: number;
  moves: Annotated[];
};

const NAG: Partial<Record<MoveReview["classification"], string>> = {
  inaccuracy: "$6",
  mistake: "$2",
  blunder: "$4",
};

const LINE_PLIES = 6;

const moveNumber = (fen: string) => Number(fen.split(" ")[5] ?? "1");

const prefix = (move: Pick<Annotated, "color" | "fenBefore">, force: boolean) => {
  const number = moveNumber(move.fenBefore);
  if (move.color === "w") return `${number}. `;
  return force ? `${number}... ` : "";
};

const evalOf = (score: Score) =>
  score.kind === "mate" ? `#${score.value}` : (score.value / 100).toFixed(2);

const pad = (value: number) => String(value).padStart(2, "0");

const clockOf = (seconds: number) => {
  const whole = Math.max(0, Math.round(seconds));
  return `${Math.floor(whole / 3600)}:${pad(Math.floor(whole / 60) % 60)}:${pad(whole % 60)}`;
};

const commentOf = (move: Annotated) => {
  const clock = move.clockSeconds === null ? "" : ` [%clk ${clockOf(move.clockSeconds)}]`;
  return `{[%eval ${evalOf(move.scoreAfter)}]${clock}}`;
};

const sanLine = (fen: string, uciMoves: string[]) => {
  const board = new Chess(fen);
  const tokens: string[] = [];
  for (const uci of uciMoves.slice(0, LINE_PLIES)) {
    const before = { color: board.turn(), fenBefore: board.fen() };
    try {
      const played = board.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        ...(uci.length > 4 ? { promotion: uci.slice(4) } : {}),
      });
      tokens.push(`${prefix(before, tokens.length === 0)}${played.san}`);
    } catch {
      break;
    }
  }
  return tokens;
};

const variationOf = (move: Annotated) => {
  const line = sanLine(move.fenBefore, move.bestPv);
  return line.length > 0 ? ` (${line.join(" ")})` : "";
};

const moveText = (move: Annotated) => {
  const nag = NAG[move.classification];
  const head = `${prefix(move, true)}${move.san}${nag ? ` ${nag}` : ""}`;
  return `${head} ${commentOf(move)}${nag ? variationOf(move) : ""}`;
};

const quoted = (value: string) => value.replaceAll("\\", "\\\\").replaceAll('"', '\\"');

export const annotatePgn = ({ headers, engine, depth, moves }: AnnotateInput): string => {
  const tags = { ...headers, Annotator: `chess-review (${engine}, depth ${depth})` };
  const tagLines = Object.entries(tags).map(
    ([key, value]) => `[${key} "${quoted(value)}"]`,
  );
  const body = moves.map(moveText);
  return `${tagLines.join("\n")}\n\n${[...body, headers.Result ?? "*"].join(" ")}\n`;
};
