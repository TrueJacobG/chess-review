type Window = { start: number; count: number };

type Options = { limit: number; windowMs: number; now: () => Date };

const PRUNE_ABOVE = 10_000;

export type RateLimiter = { take(key: string): boolean };

export const createRateLimiter = ({ limit, windowMs, now }: Options): RateLimiter => {
  const windows = new Map<string, Window>();

  const prune = (at: number) => {
    for (const [key, window] of windows)
      if (at - window.start >= windowMs) windows.delete(key);
  };

  return {
    take: (key) => {
      const at = now().getTime();
      if (windows.size > PRUNE_ABOVE) prune(at);
      const current = windows.get(key);
      if (!current || at - current.start >= windowMs) {
        windows.set(key, { start: at, count: 1 });
        return true;
      }
      if (current.count >= limit) return false;
      windows.set(key, { start: current.start, count: current.count + 1 });
      return true;
    },
  };
};
