import { analyzeAndStore } from "../analysis/analyzeAndStore.ts";
import type { AnalyzeError } from "../analysis/analyzeGame.ts";
import { selectGames } from "../analysis/selectGames.ts";
import { colorOf, countClassifications } from "../analysis/summary.ts";
import type { Game } from "../chesscom/game.ts";
import { LOCAL_DEVICE } from "../db/device.ts";
import { openStores, type Stores } from "../db/openStores.ts";
import { createEngine } from "../engine/engine.ts";
import { spawnTransport } from "../engine/spawnTransport.ts";
import { type Cli, parseCli } from "./shared.ts";

const INSTALL_HELP = `Install Stockfish, then run this again:
  macOS:    brew install stockfish
  Ubuntu:   sudo apt install stockfish
  Windows:  download from https://stockfishchess.org/download/ and pass --engine <path to stockfish.exe>`;

const describeError = (error: AnalyzeError): string => {
  switch (error) {
    case "invalid-pgn":
      return "could not read this game's moves";
    case "not-found":
      return "Stockfish was not found";
    case "engine-crashed":
      return "Stockfish stopped unexpectedly";
  }
};

const parseLast = (raw: string | undefined): number | null => {
  if (raw === undefined) return 5;
  const value = Number(raw);
  return Number.isInteger(value) && value >= 1 ? value : null;
};

const label = (game: Game, username: string) => {
  const color = colorOf(game, username);
  const opponent = color === "w" ? game.black.username : game.white.username;
  return `${game.playedAt.slice(0, 10)} vs ${opponent}`;
};

const analyzeStored = async (
  stores: Stores,
  { config, values, player }: Cli,
  last: number,
): Promise<number> => {
  const { engine: engineConfig } = config;
  const games = await stores.games.listGames(player);
  if (games.length === 0) {
    console.error("error: no games stored yet, run `chess-review sync` first");
    return 1;
  }
  const { reviews } = stores;
  const selected = selectGames(games, await reviews.reviewedGames(LOCAL_DEVICE), {
    uuid: values.uuid,
    last,
    all: values.all === true,
    force: values.force === true,
    depth: engineConfig.depth,
  });
  if (selected.length === 0) {
    console.log(
      `Nothing to analyze: the selected games are already analyzed at depth ${engineConfig.depth}. Use --force to redo them.`,
    );
    return 0;
  }

  const started = await createEngine(spawnTransport(engineConfig.path), {
    threads: engineConfig.threads,
    hashMb: engineConfig.hashMb,
    multiPv: 1,
    depth: engineConfig.depth,
  });
  if (!started.ok) {
    console.error(`error: ${describeError(started.error)} ("${engineConfig.path}")`);
    if (started.error === "not-found") console.error(INSTALL_HELP);
    return 1;
  }
  const engine = started.value;
  console.log(
    `Analyzing ${selected.length} games with ${engine.name} at depth ${engineConfig.depth}`,
  );

  const deps = {
    engine,
    reviews,
    deviceId: LOCAL_DEVICE,
    now: () => new Date(),
    depth: engineConfig.depth,
  };
  for (const [index, game] of selected.entries()) {
    const heading = `[${index + 1}/${selected.length}] ${label(game, player.username)}`;
    const result = await analyzeAndStore(deps, game, (done, total) => {
      if (process.stdout.isTTY) {
        process.stdout.write(`\r${heading}  position ${done}/${total}`);
      }
    });
    if (process.stdout.isTTY) process.stdout.write("\r\x1b[K");
    if (!result.ok) {
      console.error(`${heading}: ${describeError(result.error)}`);
      engine.close();
      return 1;
    }
    const color = colorOf(game, player.username) ?? "w";
    const { moves, accuracy } = result.value;
    const mine = accuracy[color === "w" ? "white" : "black"];
    const theirs = accuracy[color === "w" ? "black" : "white"];
    const counts = countClassifications(moves, color);
    console.log(
      `${heading}  accuracy ${mine ?? "-"} (opponent ${theirs ?? "-"})  ${counts.blunder} blunders, ${counts.mistake} mistakes, ${counts.inaccuracy} inaccuracies`,
    );
  }
  engine.close();
  return 0;
};

export const runAnalyze = async (args: string[]): Promise<number> => {
  const cli = parseCli(args);
  if (!cli.ok) return cli.error;
  const { config, values } = cli.value;

  const last = parseLast(values.last);
  if (last === null) {
    console.error("error: last must be a whole number of 1 or more");
    return 2;
  }

  const stores = await openStores(config);
  try {
    return await analyzeStored(stores, cli.value, last);
  } finally {
    await stores.close();
  }
};
