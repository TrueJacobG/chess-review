import { z } from "zod";

export const siteSchema = z.enum(["chesscom", "lichess"]);
export type Site = z.infer<typeof siteSchema>;
export type Player = { site: Site; username: string };

export const DEFAULT_SITE: Site = "chesscom";

export const SITE_NAME: Record<Site, string> = {
  chesscom: "chess.com",
  lichess: "Lichess",
};

const NAME: Record<Site, RegExp> = {
  chesscom: /^[A-Za-z0-9_-]{3,25}$/,
  lichess: /^[A-Za-z0-9_-]{2,30}$/,
};

const LINKS: { site: Site; pattern: RegExp }[] = [
  { site: "chesscom", pattern: /chess\.com\/member\/([^/?#]+)/i },
  { site: "lichess", pattern: /lichess\.org\/@\/([^/?#]+)/i },
];

export const isSite = (value: string): value is Site =>
  siteSchema.safeParse(value).success;

const linkedPlayer = (raw: string): Player | null => {
  const text = raw.trim();
  for (const { site, pattern } of LINKS) {
    const username = pattern.exec(text)?.[1];
    if (username) return { site, username };
  }
  return null;
};

export const parsePlayer = (raw: string, site: Site): Player | null => {
  const found = linkedPlayer(raw) ?? { site, username: raw.trim() };
  return NAME[found.site].test(found.username)
    ? { site: found.site, username: found.username.toLowerCase() }
    : null;
};

export const playerKey = ({ site, username }: Player) => `${site}:${username}`;
