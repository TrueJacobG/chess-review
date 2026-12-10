import { cpSync, mkdirSync } from "node:fs";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

const outDir = "../../dist/web";
const engineFiles = [
  "stockfish-19.js",
  "stockfish-19.wasm",
  "stockfish-19-lite-single.js",
  "stockfish-19-lite-single.wasm",
];

const copyEngine = (): Plugin => ({
  name: "copy-engine",
  apply: "build",
  closeBundle: () => {
    mkdirSync("dist/web/engine", { recursive: true });
    for (const file of engineFiles)
      cpSync(`node_modules/stockfish/bin/${file}`, `dist/web/engine/${file}`);
  },
});

export default defineConfig({
  root: "src/web",
  plugins: [react(), tailwindcss(), copyEngine()],
  build: { outDir, emptyOutDir: true },
  server: { proxy: { "/api": "http://127.0.0.1:4173" } },
});
