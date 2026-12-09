const UNKNOWN = "Unknown opening";
const ECO_URL = /\[ECOUrl "([^"]+)"\]/;
const FAMILY_END = new Set(["Defense", "Opening", "Game", "Gambit", "Attack", "System"]);

export const openingFamily = (pgn: string): string => {
  const slug = ECO_URL.exec(pgn)?.[1]?.split("/").pop();
  if (!slug) return UNKNOWN;
  const parts = slug.split("-").filter((word) => word !== "");
  const moveStart = parts.findIndex((word) => /^\d/.test(word));
  const words = moveStart === -1 ? parts : parts.slice(0, moveStart);
  const end = words.findIndex((word) => FAMILY_END.has(word));
  const family = end === -1 ? words.slice(0, 3) : words.slice(0, end + 1);
  return family.length === 0 ? UNKNOWN : family.join(" ");
};
