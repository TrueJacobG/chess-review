import { z } from "zod";
import { err, ok, type Result } from "../result.ts";
import { createHttp } from "../sync/http.ts";
import type { ClientError, FetchLike, GameSource } from "../sync/source.ts";
import { parseArchive } from "./parseArchive.ts";

type ClientOptions = { fetch: FetchLike; userAgent: string };

const API = "https://api.chess.com/pub/player/";
const ARCHIVE_MONTH = /\/games\/(\d{4})\/(\d{2})$/;
const archiveList = z.object({ archives: z.array(z.string()) });

const parseJson = (text: string): Result<unknown, ClientError> => {
  try {
    return ok(JSON.parse(text));
  } catch {
    return err("invalid-response");
  }
};

const monthOf = (url: string) => {
  const match = ARCHIVE_MONTH.exec(url);
  return match ? `${match[1]}-${match[2]}` : null;
};

const playerUrl = (username: string) =>
  `${API}${encodeURIComponent(username.toLowerCase())}`;

export const createChessComClient = (options: ClientOptions): GameSource => {
  const http = createHttp(options);
  const getJson = async (url: string) => {
    const body = await http(url, "application/json");
    return body.ok ? parseJson(body.value) : body;
  };

  return {
    listMonths: async (username) => {
      const body = await getJson(`${playerUrl(username)}/games/archives`);
      if (!body.ok) return body;
      const parsed = archiveList.safeParse(body.value);
      if (!parsed.success) return err("invalid-response");
      return ok(parsed.data.archives.map(monthOf).filter((month) => month !== null));
    },
    getMonth: async (username, month) => {
      const body = await getJson(
        `${playerUrl(username)}/games/${month.replace("-", "/")}`,
      );
      if (!body.ok) return body;
      const archive = parseArchive(body.value);
      return archive.ok ? ok({ ...archive.value, complete: true }) : archive;
    },
  };
};
