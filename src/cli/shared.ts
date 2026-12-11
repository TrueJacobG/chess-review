import { parseArgs } from "node:util";
import { type Config, loadConfig } from "../config.ts";
import { err, ok, type Result } from "../result.ts";
import type { Player } from "../shared/player.ts";

export type CliValues = {
  db?: string | undefined;
  contact?: string | undefined;
  engine?: string | undefined;
  depth?: string | undefined;
  threads?: string | undefined;
  hash?: string | undefined;
  port?: string | undefined;
  last?: string | undefined;
  uuid?: string | undefined;
  all?: boolean | undefined;
  force?: boolean | undefined;
  site?: string | undefined;
};

export type ServeCli = { config: Config; values: CliValues };
export type Cli = ServeCli & { player: Player };

export const parseServeCli = (args: string[]): Result<ServeCli, number> => {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      db: { type: "string" },
      contact: { type: "string" },
      engine: { type: "string" },
      depth: { type: "string" },
      threads: { type: "string" },
      hash: { type: "string" },
      port: { type: "string" },
      last: { type: "string" },
      uuid: { type: "string" },
      all: { type: "boolean" },
      force: { type: "boolean" },
      site: { type: "string" },
    },
  });
  const config = loadConfig({
    env: process.env,
    flags: {
      username: positionals[0],
      site: values.site,
      db: values.db,
      contact: values.contact,
      engine: values.engine,
      depth: values.depth,
      threads: values.threads,
      hash: values.hash,
      port: values.port,
    },
  });
  if (config.ok) return ok({ config: config.value, values });
  for (const message of config.error) console.error(`error: ${message}`);
  return err(2);
};

export const parseCli = (args: string[]): Result<Cli, number> => {
  const cli = parseServeCli(args);
  if (!cli.ok) return cli;
  const { username, site } = cli.value.config;
  if (username !== null) return ok({ ...cli.value, player: { site, username } });
  console.error(
    "error: username is required: pass it on the command line or set CHESS_REVIEW_USERNAME",
  );
  return err(2);
};
