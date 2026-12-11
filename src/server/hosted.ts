import type { FastifyInstance, FastifyRequest } from "fastify";
import { sendProblem } from "./problem.ts";
import { createRateLimiter, type RateLimiter } from "./rateLimiter.ts";

export type HostedDeps = { newDeviceId: () => string };

type Bucket = "sync" | "upload" | "read";

const COOKIE = "chess_review_device";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const YEAR_SECONDS = 365 * 24 * 60 * 60;
const HOUR_MS = 60 * 60 * 1000;
const LIMITS: Record<Bucket, number> = { sync: 30, upload: 300, read: 600 };

export const deviceFromCookie = (header: string | undefined): string | null => {
  const value = header
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${COOKIE}=`))
    ?.slice(COOKIE.length + 1);
  return value !== undefined && UUID.test(value) ? value : null;
};

const deviceCookie = (deviceId: string) =>
  `${COOKIE}=${deviceId}; Path=/; Max-Age=${YEAR_SECONDS}; HttpOnly; Secure; SameSite=Lax`;

const bucketOf = (request: FastifyRequest): Bucket => {
  if (request.method !== "POST") return "read";
  if (request.url.endsWith("/sync") || request.url.includes("/sync?")) return "sync";
  return request.url.endsWith("/review") ? "upload" : "read";
};

const clientAddress = (request: FastifyRequest) => {
  const forwarded = request.headers["cf-connecting-ip"];
  return typeof forwarded === "string" && forwarded !== "" ? forwarded : request.ip;
};

export const registerHosted = (
  app: FastifyInstance,
  { newDeviceId }: HostedDeps,
  now: () => Date,
) => {
  const limiters: Record<Bucket, RateLimiter> = {
    sync: createRateLimiter({ limit: LIMITS.sync, windowMs: HOUR_MS, now }),
    upload: createRateLimiter({ limit: LIMITS.upload, windowMs: HOUR_MS, now }),
    read: createRateLimiter({ limit: LIMITS.read, windowMs: HOUR_MS, now }),
  };

  app.addHook("onRequest", async (request, reply) => {
    const known = deviceFromCookie(request.headers.cookie);
    request.deviceId = known ?? newDeviceId();
    if (!known) reply.header("set-cookie", deviceCookie(request.deviceId));
    if (!request.url.startsWith("/api/")) return;
    if (!limiters[bucketOf(request)].take(clientAddress(request))) {
      return sendProblem(
        reply,
        429,
        "rate-limited",
        "Too many requests, try again later",
      );
    }
  });

  app.addHook("onSend", async (_request, reply, payload) => {
    reply.header("cross-origin-opener-policy", "same-origin");
    reply.header("cross-origin-embedder-policy", "require-corp");
    return payload;
  });
};
