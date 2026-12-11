import { err, ok, type Result } from "../result.ts";
import type { ClientError, FetchLike } from "./source.ts";

type HttpOptions = { fetch: FetchLike; userAgent: string; idleMs?: number };

const IDLE_MS = 30_000;

const statusError = (status: number): ClientError | null => {
  if (status === 404) return "not-found";
  if (status === 429) return "rate-limited";
  return status >= 200 && status < 300 ? null : "http-error";
};

const readAll = async (body: ReadableStream<Uint8Array>, onData: () => void) => {
  const decoder = new TextDecoder();
  let text = "";
  for await (const chunk of body) {
    onData();
    text += decoder.decode(chunk, { stream: true });
  }
  return text + decoder.decode();
};

export const createHttp =
  ({ fetch, userAgent, idleMs = IDLE_MS }: HttpOptions) =>
  async (url: string, accept: string): Promise<Result<string, ClientError>> => {
    const controller = new AbortController();
    let timer = setTimeout(() => controller.abort(), idleMs);
    const stillAlive = () => {
      clearTimeout(timer);
      timer = setTimeout(() => controller.abort(), idleMs);
    };
    try {
      const response = await fetch(url, {
        headers: { "User-Agent": userAgent, Accept: accept },
        signal: controller.signal,
      });
      const failure = statusError(response.status);
      if (failure) {
        await response.body?.cancel();
        return err(failure);
      }
      return ok(response.body ? await readAll(response.body, stillAlive) : "");
    } catch {
      return err("network");
    } finally {
      clearTimeout(timer);
    }
  };
