import type { UsageEvent } from "../shared/api.ts";
import { isHosted } from "./mode.ts";

type Consent = "granted" | "denied";

const KEY = "chess_review_analytics";

export const readConsent = (): Consent | null => {
  try {
    const value = window.localStorage.getItem(KEY);
    return value === "granted" || value === "denied" ? value : null;
  } catch {
    return null;
  }
};

const listeners = new Set<() => void>();

export const subscribeConsent = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const store = (write: (storage: Storage) => void) => {
  try {
    write(window.localStorage);
  } catch {
    return;
  } finally {
    for (const listener of listeners) listener();
  }
};

export const saveConsent = (consent: Consent) =>
  store((storage) => storage.setItem(KEY, consent));

export const resetConsent = () => store((storage) => storage.removeItem(KEY));

export const pageOf = (pathname: string): UsageEvent["page"] => {
  if (pathname === "/paste") return "paste";
  if (!pathname.startsWith("/p/")) return "home";
  if (pathname.includes("/games/")) return "review";
  return pathname.endsWith("/stats") ? "stats" : "player";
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
