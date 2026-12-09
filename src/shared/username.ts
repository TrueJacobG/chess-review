const USERNAME = /^[A-Za-z0-9_-]{3,25}$/;
const PROFILE_LINK = /chess\.com\/member\/([^/?#]+)/i;

export const extractUsername = (raw: string): string =>
  PROFILE_LINK.exec(raw.trim())?.[1] ?? raw.trim();

export const isUsername = (value: string): boolean => USERNAME.test(value);

export const parseUsername = (raw: string): string | null => {
  const username = extractUsername(raw);
  return isUsername(username) ? username.toLowerCase() : null;
};
