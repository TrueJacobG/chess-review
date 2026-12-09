import { err, ok, type Result } from "./result.ts";

const VERSION = "0.1.0";
const REPO_URL = "https://github.com/TrueJacobG/chess-review";
const USERNAME = /^[A-Za-z0-9_-]{3,25}$/;
const PROFILE_LINK = /chess\.com\/member\/([^/?#]+)/i;

export type Config = {
  username: string;
  dbPath: string;
  userAgent: string;
};

export type Flags = {
  username?: string | undefined;
  db?: string | undefined;
  contact?: string | undefined;
};

type Input = {
  env: Readonly<Record<string, string | undefined>>;
  flags: Flags;
};

const clean = (value: string | undefined) => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
};

const usernameFrom = (raw: string) => PROFILE_LINK.exec(raw)?.[1] ?? raw;

const userAgent = (contact: string | undefined) =>
  `chess-review/${VERSION} (+${REPO_URL}${contact ? `; ${contact}` : ""})`;

export const loadConfig = ({ env, flags }: Input): Result<Config, string[]> => {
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
  return ok({
    username: username.toLowerCase(),
    dbPath: clean(flags.db) ?? clean(env.CHESS_REVIEW_DB) ?? "data/chess-review.db",
    userAgent: userAgent(clean(flags.contact) ?? clean(env.CHESS_REVIEW_CONTACT)),
  });
};
