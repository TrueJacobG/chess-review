import { describe, expect, it } from "vitest";
import { createHttp } from "./http.ts";

const userAgent = "chess-review (tester)";

const streamOf = (chunks: string[], gapMs: number) =>
  new ReadableStream<Uint8Array>({
    async start(controller) {
      for (const chunk of chunks) {
        await new Promise((resolve) => setTimeout(resolve, gapMs));
        controller.enqueue(new TextEncoder().encode(chunk));
      }
      controller.close();
    },
  });

describe("http", () => {
  it("sends the User-Agent and Accept headers and reads the body", async () => {
    let headers = new Headers();
    const get = createHttp({
      fetch: async (_url, init) => {
        headers = new Headers(init?.headers);
        return new Response("hello");
      },
      userAgent,
    });

    expect(await get("https://example.test", "text/plain")).toEqual({
      ok: true,
      value: "hello",
    });
    expect(headers.get("user-agent")).toBe(userAgent);
    expect(headers.get("accept")).toBe("text/plain");
  });

  it("keeps reading a slow body as long as data keeps coming", async () => {
    const get = createHttp({
      fetch: async () =>
        new Response(
          streamOf(
            Array.from({ length: 30 }, () => "a"),
            5,
          ),
        ),
      userAgent,
      idleMs: 80,
    });

    expect(await get("https://example.test", "text/plain")).toEqual({
      ok: true,
      value: "a".repeat(30),
    });
  });

  it("gives up when the body stalls", async () => {
    const get = createHttp({
      fetch: async (_url, init) =>
        new Response(
          new ReadableStream({
            start(controller) {
              init?.signal?.addEventListener("abort", () =>
                controller.error(new Error("aborted")),
              );
            },
          }),
        ),
      userAgent,
      idleMs: 20,
    });

    expect(await get("https://example.test", "text/plain")).toEqual({
      ok: false,
      error: "network",
    });
  });

  it.each([
    [404, "not-found"],
    [429, "rate-limited"],
    [500, "http-error"],
  ])("maps HTTP %i to %s", async (status, error) => {
    const get = createHttp({
      fetch: async () => new Response(null, { status }),
      userAgent,
    });

    expect(await get("https://example.test", "text/plain")).toEqual({ ok: false, error });
  });

  it("reports a failed request", async () => {
    const get = createHttp({
      fetch: async () => {
        throw new Error("offline");
      },
      userAgent,
    });

    expect(await get("https://example.test", "text/plain")).toEqual({
      ok: false,
      error: "network",
    });
  });
});
