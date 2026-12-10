import { describe, expect, it } from "vitest";
import { createRateLimiter } from "./rateLimiter.ts";

const HOUR = 60 * 60 * 1000;

const clock = () => {
  let at = Date.UTC(2026, 11, 10);
  return { now: () => new Date(at), advance: (ms: number) => (at += ms) };
};

describe("rate limiter", () => {
  it("allows up to the limit per key in a window, then refuses", () => {
    const { now } = clock();
    const limiter = createRateLimiter({ limit: 2, windowMs: HOUR, now });

    expect([limiter.take("a"), limiter.take("a"), limiter.take("a")]).toEqual([
      true,
      true,
      false,
    ]);
  });

  it("counts each key on its own", () => {
    const { now } = clock();
    const limiter = createRateLimiter({ limit: 1, windowMs: HOUR, now });
    limiter.take("a");

    expect(limiter.take("b")).toBe(true);
  });

  it("starts a fresh window once the old one has passed", () => {
    const { now, advance } = clock();
    const limiter = createRateLimiter({ limit: 1, windowMs: HOUR, now });
    limiter.take("a");

    advance(HOUR - 1);
    expect(limiter.take("a")).toBe(false);
    advance(1);
    expect(limiter.take("a")).toBe(true);
  });
});
