import { availableParallelism } from "node:os";
import { err, ok, type Result } from "./result.ts";
import {
  DEFAULT_SITE,
  isSite,
  parsePlayer,
  SITE_NAME,
  type Site,
} from "./shared/player.ts";

const VERSION = "0.1.0";
const REPO_URL = "https://github.com/TrueJacobG/chess-review";

export type EngineConfig = {
  path: string;
  depth: number;
  threads: number;
  hashMb: number;
};

export type Mode = "local" | "hosted";

export type Config = {
  mode: Mode;
  host: string;
  proxySecret: string | null;
  username: string | null;
  site: Site;
  dbPath: string;
  databaseUrl: string | null;
  userAgent: string;
  port: number;
  engine: EngineConfig;
};

export type Flags = {
  username?: string | undefined;
  site?: string | undefined;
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

const POSTGRES_URL = /^postgres(ql)?:\/\//;

const databaseUrl = (raw: string | undefined): Result<string | null, string> => {
  if (raw === undefined) return ok(null);
  return POSTGRES_URL.test(raw)
    ? ok(raw)
    : err("database url must start with postgres:// or postgresql://");
};

const LOOPBACK = "127.0.0.1";

const modeOf = (raw: string | undefined): Result<Mode, string> => {
  if (raw === undefined || raw === "local") return ok("local");
  if (raw === "hosted") return ok("hosted");
  return err(`mode must be "local" or "hosted", got "${raw}"`);
};

const hostOf = (
  raw: string | undefined,
  mode: Result<Mode, string>,
): Result<string, string> => {
  if (raw === undefined || raw === LOOPBACK) return ok(LOOPBACK);
  return mode.ok && mode.value === "hosted"
    ? ok(raw)
    : err("host can only change with CHESS_REVIEW_MODE=hosted");
};

const SECRET_MIN = 32;

const proxySecretOf = (
  raw: string | undefined,
  mode: Result<Mode, string>,
): Result<string | null, string> => {
  if (raw === undefined) return ok(null);
  if (!mode.ok || mode.value !== "hosted")
    return err("proxy secret can only be set with CHESS_REVIEW_MODE=hosted");
  return raw.length >= SECRET_MIN
    ? ok(raw)
    : err(`proxy secret must be at least ${SECRET_MIN} characters`);
};

const defaultThreads = (cpuCount: number) => Math.min(8, Math.max(1, cpuCount - 2));

export const loadConfig = ({
  env,
  flags,
  cpuCount = availableParallelism(),
}: Input): Result<Config, string[]> => {
  const rawUsername = clean(flags.username) ?? clean(env.CHESS_REVIEW_USERNAME);
  const rawSite = clean(flags.site) ?? clean(env.CHESS_REVIEW_SITE) ?? DEFAULT_SITE;
  if (!isSite(rawSite))
    return err([`site must be chesscom or lichess, got "${rawSite}"`]);
  const player = rawUsername === undefined ? null : parsePlayer(rawUsername, rawSite);
  if (rawUsername !== undefined && player === null) {
    return err([
      `username "${rawUsername}" is not a valid ${SITE_NAME[rawSite]} username (letters, digits, "_" or "-")`,
    ]);
  }
  const username = player?.username ?? null;
  const site = player?.site ?? rawSite;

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

  const database = databaseUrl(clean(env.CHESS_REVIEW_DATABASE_URL));
  const mode = modeOf(clean(env.CHESS_REVIEW_MODE));
  const host = hostOf(clean(env.CHESS_REVIEW_HOST), mode);
  const proxySecret = proxySecretOf(clean(env.CHESS_REVIEW_PROXY_SECRET), mode);

  const errors = [
    depth,
    threads,
    hashMb,
    port,
    database,
    mode,
    host,
    proxySecret,
  ].flatMap((setting) => (setting.ok ? [] : [setting.error]));
  if (
    !depth.ok ||
    !threads.ok ||
    !hashMb.ok ||
    !port.ok ||
    !database.ok ||
    !mode.ok ||
    !host.ok ||
    !proxySecret.ok
  )
    return err(errors);

  return ok({
    mode: mode.value,
    host: host.value,
    proxySecret: proxySecret.value,
    username,
    site,
    dbPath: clean(flags.db) ?? clean(env.CHESS_REVIEW_DB) ?? "data/chess-review.db",
    databaseUrl: database.value,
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
