import { createHash, timingSafeEqual } from "node:crypto";
import type { FastifyInstance, FastifyRequest } from "fastify";
import type { EventStore } from "../db/eventStore.ts";
import { sendProblem } from "./problem.ts";
import { createRateLimiter, type RateLimiter } from "./rateLimiter.ts";

export type HostedDeps = {
  newDeviceId: () => string;
  proxySecret: string | null;
  events: EventStore;
};

type Bucket = "sync" | "upload" | "events" | "read";

const COOKIE = "chess_review_device";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const YEAR_SECONDS = 365 * 24 * 60 * 60;
const HOUR_MS = 60 * 60 * 1000;
const LIMITS: Record<Bucket, number> = { sync: 30, upload: 300, events: 600, read: 600 };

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
  if (request.url === "/api/events") return "events";
  if (request.url.endsWith("/sync") || request.url.includes("/sync?")) return "sync";
  return request.url.endsWith("/review") ? "upload" : "read";
};

const PROXY_SECRET_HEADER = "x-chess-proxy-secret";
const PROXY_CLIENT_HEADER = "x-chess-client-ip";

const digest = (value: string) => createHash("sha256").update(value).digest();

const hasSecret = (request: FastifyRequest, secret: string) => {
  const sent = request.headers[PROXY_SECRET_HEADER];
  return typeof sent === "string" && timingSafeEqual(digest(sent), digest(secret));
};

const headerValue = (request: FastifyRequest, name: string) => {
  const value = request.headers[name];
  return typeof value === "string" && value !== "" ? value : null;
};

const clientAddress = (request: FastifyRequest, behindProxy: boolean) =>
  (behindProxy
    ? headerValue(request, PROXY_CLIENT_HEADER)
    : headerValue(request, "cf-connecting-ip")) ?? request.ip;

export const registerHosted = (
  app: FastifyInstance,
  { newDeviceId, proxySecret }: HostedDeps,
  now: () => Date,
) => {
  const limiters: Record<Bucket, RateLimiter> = {
    sync: createRateLimiter({ limit: LIMITS.sync, windowMs: HOUR_MS, now }),
    upload: createRateLimiter({ limit: LIMITS.upload, windowMs: HOUR_MS, now }),
    events: createRateLimiter({ limit: LIMITS.events, windowMs: HOUR_MS, now }),
    read: createRateLimiter({ limit: LIMITS.read, windowMs: HOUR_MS, now }),
  };

  app.addHook("onRequest", async (request, reply) => {
    if (proxySecret !== null && !hasSecret(request, proxySecret)) {
      return sendProblem(reply, 403, "forbidden", "Use the public address of this site");
    }
    if (!request.url.startsWith("/api/")) return;
    const known = deviceFromCookie(request.headers.cookie);
    request.deviceId = known ?? newDeviceId();
    if (!known) reply.header("set-cookie", deviceCookie(request.deviceId));
    if (!limiters[bucketOf(request)].take(clientAddress(request, proxySecret !== null))) {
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
