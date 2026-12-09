import { availableParallelism } from "node:os";
import { err, ok, type Result } from "./result.ts";

const VERSION = "0.1.0";
const REPO_URL = "https://github.com/TrueJacobG/chess-review";
const USERNAME = /^[A-Za-z0-9_-]{3,25}$/;
const PROFILE_LINK = /chess\.com\/member\/([^/?#]+)/i;

export type EngineConfig = {
  path: string;
  depth: number;
  threads: number;
  hashMb: number;
};

export type Config = {
  username: string;
  dbPath: string;
  userAgent: string;
  port: number;
  engine: EngineConfig;
};

export type Flags = {
  username?: string | undefined;
  db?: string | undefined;
  contact?: string | undefined;
  engine?: string | undefined;
  depth?: string | undefined;
  threads?: string | undefined;
  hash?: string | undefined;
  port?: string | undefined;
};

type Env = Readonly<Record<string, string | undefined>>;

type Input = {
  env: Env;
  flags: Flags;
  cpuCount?: number;
};

type IntegerSetting = {
  name: string;
  raw: string | undefined;
  min: number;
  max: number;
  fallback: number;
};

const clean = (value: string | undefined) => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
};

const usernameFrom = (raw: string) => PROFILE_LINK.exec(raw)?.[1] ?? raw;

const userAgent = (contact: string | undefined) =>
  `chess-review/${VERSION} (+${REPO_URL}${contact ? `; ${contact}` : ""})`;

const integer = ({
  name,
  raw,
  min,
  max,
  fallback,
}: IntegerSetting): Result<number, string> => {
  if (raw === undefined) return ok(fallback);
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min || value > max) {
    return err(`${name} must be a whole number from ${min} to ${max}, got "${raw}"`);
  }
  return ok(value);
};

const defaultThreads = (cpuCount: number) => Math.min(8, Math.max(1, cpuCount - 2));

export const loadConfig = ({
  env,
  flags,
  cpuCount = availableParallelism(),
}: Input): Result<Config, string[]> => {
  const rawUsername = clean(flags.username) ?? clean(env.CHESS_REVIEW_USERNAME);
  if (!rawUsername) {
    return err([
      "username is required: pass it on the command line or set CHESS_REVIEW_USERNAME",
    ]);
  }
  const username = usernameFrom(rawUsername);
  if (!USERNAME.test(username)) {
    return err([
      `username "${username}" is not a valid chess.com username (3-25 letters, digits, "_" or "-")`,
    ]);
  }

  const depth = integer({
    name: "depth",
    raw: clean(flags.depth) ?? clean(env.CHESS_REVIEW_DEPTH),
    min: 1,
    max: 40,
    fallback: 18,
  });
  const threads = integer({
    name: "threads",
    raw: clean(flags.threads) ?? clean(env.CHESS_REVIEW_THREADS),
    min: 1,
    max: 256,
    fallback: defaultThreads(cpuCount),
  });
  const hashMb = integer({
    name: "hash",
    raw: clean(flags.hash) ?? clean(env.CHESS_REVIEW_HASH_MB),
    min: 1,
    max: 65536,
    fallback: 512,
  });
  const port = integer({
    name: "port",
    raw: clean(flags.port) ?? clean(env.CHESS_REVIEW_PORT),
    min: 1,
    max: 65535,
    fallback: 4173,
  });

  const errors = [depth, threads, hashMb, port].flatMap((setting) =>
    setting.ok ? [] : [setting.error],
  );
  if (!depth.ok || !threads.ok || !hashMb.ok || !port.ok) return err(errors);

  return ok({
    username: username.toLowerCase(),
    dbPath: clean(flags.db) ?? clean(env.CHESS_REVIEW_DB) ?? "data/chess-review.db",
    userAgent: userAgent(clean(flags.contact) ?? clean(env.CHESS_REVIEW_CONTACT)),
    port: port.value,
    engine: {
      path: clean(flags.engine) ?? clean(env.CHESS_REVIEW_ENGINE) ?? "stockfish",
      depth: depth.value,
      threads: threads.value,
      hashMb: hashMb.value,
    },
  });
};
