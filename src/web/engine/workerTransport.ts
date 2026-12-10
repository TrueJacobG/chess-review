import type { ExitReason, Transport } from "../../engine/types.ts";

type WorkerLike = {
  postMessage(message: unknown, transfer?: Transferable[]): void;
  addEventListener(type: "message", handler: (event: MessageEvent) => void): void;
  addEventListener(type: "error", handler: () => void): void;
  terminate(): void;
};

const PROBE = "setoption name CanOutputEngineDownloadProgress";
const WILL_REPORT = "info WillOutputEngineDownloadProgress";

export const workerTransport = (
  worker: WorkerLike,
  onDownload: (percent: number | null) => void = () => {},
): Transport => {
  let lineHandler: (line: string) => void = () => {};
  let exitHandler: (reason: ExitReason) => void = () => {};
  let started = false;

  worker.addEventListener("message", (event) => {
    const { data } = event;
    if (typeof data !== "string") return;
    started = true;
    if (data === WILL_REPORT) {
      const channel = new MessageChannel();
      channel.port1.onmessage = (progress) => {
        const value: unknown = progress.data?.percent;
        if (typeof value !== "number") return;
        onDownload(value >= 1 ? null : value);
        if (value >= 1) channel.port1.close();
      };
      worker.postMessage({ progressPort: channel.port2 }, [channel.port2]);
      return;
    }
    for (const line of data.split("\n")) if (line !== "") lineHandler(line);
  });
  worker.addEventListener("error", () => {
    onDownload(null);
    exitHandler(started ? "exited" : "not-found");
  });
  worker.postMessage(PROBE);

  return {
    send: (line) => worker.postMessage(line),
    onLine: (handler) => {
      lineHandler = handler;
    },
    onExit: (handler) => {
      exitHandler = handler;
    },
    close: () => worker.terminate(),
  };
};
