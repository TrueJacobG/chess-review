import type { ExitReason, Transport } from "../engine/types.ts";

type Emit = (line: string) => void;
type Responder = (command: string, emit: Emit) => void;

export const scriptedTransport = (respond: Responder) => {
  const sent: string[] = [];
  let lineHandler: Emit = () => {};
  let exitHandler: (reason: ExitReason) => void = () => {};
  let closed = false;
  const transport: Transport = {
    send: (command) => {
      sent.push(command);
      queueMicrotask(() => respond(command, (line) => lineHandler(line)));
    },
    onLine: (handler) => {
      lineHandler = handler;
    },
    onExit: (handler) => {
      exitHandler = handler;
    },
    close: () => {
      closed = true;
    },
  };
  return {
    transport,
    sent,
    crash: (reason: ExitReason) => exitHandler(reason),
    isClosed: () => closed,
  };
};

export const fakeStockfish = (infoByFen: Record<string, string[]> = {}): Responder => {
  let current = "";
  return (command, emit) => {
    if (command === "uci") {
      emit("id name Stockfish 19");
      emit("uciok");
    }
    if (command === "isready") emit("readyok");
    if (command.startsWith("position fen "))
      current = command.slice("position fen ".length);
    if (command.startsWith("go depth")) {
      for (const info of infoByFen[current] ?? []) emit(info);
      emit("bestmove e2e4");
    }
  };
};
