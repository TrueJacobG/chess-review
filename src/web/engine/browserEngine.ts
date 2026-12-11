import { createEngine } from "../../engine/engine.ts";
import {
  createEngineProvider,
  type EngineProvider,
} from "../../engine/engineProvider.ts";
import { setDownload } from "./download.ts";
import { workerTransport } from "./workerTransport.ts";

const FULL = "/engine/stockfish-19.js";
const LITE = "/engine/stockfish-19-lite-single.js";
const HASH_MB = 64;
const MAX_THREADS = 32;

type Capabilities = { isolated: boolean; sharedMemory: boolean; cores: number };

export const engineSetup = ({ isolated, sharedMemory, cores }: Capabilities) =>
  isolated && sharedMemory
    ? { url: FULL, threads: Math.min(MAX_THREADS, Math.max(1, cores - 1)) }
    : { url: LITE, threads: 1 };

const capabilities = (): Capabilities => ({
  isolated: globalThis.crossOriginIsolated === true,
  sharedMemory: typeof SharedArrayBuffer !== "undefined",
  cores: navigator.hardwareConcurrency || 2,
});

const start = (url: string, threads: number) =>
  createEngine(workerTransport(new Worker(url), setDownload), {
    threads,
    hashMb: HASH_MB,
    multiPv: 1,
    depth: 12,
  });

export const createBrowserEngine = (): EngineProvider =>
  createEngineProvider(async () => {
    const { url, threads } = engineSetup(capabilities());
    const engine = await start(url, threads);
    return engine.ok || url === LITE ? engine : start(LITE, 1);
  });
