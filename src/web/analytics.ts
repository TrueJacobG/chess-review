import type { UsageEvent } from "../shared/api.ts";
import { isHosted } from "./mode.ts";

type Consent = "granted" | "denied";

const KEY = "chess_review_analytics";

let fallback: Consent | null = null;

export const readConsent = (): Consent | null => {
  try {
    const value = window.localStorage.getItem(KEY);
    return value === "granted" || value === "denied" ? value : null;
  } catch {
    return fallback;
  }
};

const listeners = new Set<() => void>();

export const subscribeConsent = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const store = (consent: Consent | null, write: (storage: Storage) => void) => {
  fallback = consent;
  try {
    write(window.localStorage);
  } catch {
    return;
  } finally {
    for (const listener of listeners) listener();
  }
};

export const saveConsent = (consent: Consent) =>
  store(consent, (storage) => storage.setItem(KEY, consent));

export const resetConsent = () => store(null, (storage) => storage.removeItem(KEY));

export const pageOf = (pathname: string): UsageEvent["page"] => {
  if (pathname === "/paste") return "paste";
  if (!pathname.startsWith("/p/")) return "home";
  if (pathname.includes("/games/")) return "review";
  if (pathname.endsWith("/stats")) return "stats";
  if (pathname.endsWith("/openings")) return "openings";
  return pathname.endsWith("/puzzles") ? "puzzles" : "player";
};

export const track = (name: UsageEvent["name"], page: UsageEvent["page"]) => {
  if (!isHosted() || readConsent() !== "granted") return;
  void fetch(new URL("/api/events", window.location.origin), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name, page }),
    keepalive: true,
  }).catch(() => undefined);
};
