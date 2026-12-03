import { copyFile, mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const frontend = process.argv[2] ? resolve(process.argv[2]) : resolve(root, "../../../frontend");
const version = process.argv[3] ?? "8";
if (version !== "8" && version !== "9") throw new Error("Expected Schedule History version 8 or 9");
const output = resolve(root, `../../public/schedule-history-phase-v${version}`);
const fromFrontend = createRequire(resolve(frontend, "package.json"));
const { build } = await import(pathToFileURL(fromFrontend.resolve("vite")));
const { default: vue } = await import(pathToFileURL(fromFrontend.resolve("@vitejs/plugin-vue")));
await build({
  root, configFile: false, base: "./", publicDir: false,
  plugins: [vue()],
  define: { __SCHEDULE_HISTORY_REVEAL_V9__: JSON.stringify(version === "9") },
  resolve: { alias: [
    { find: /^@\/data\/scheduleHistorySource\.js$/, replacement: resolve(root, "demo-source.js") },
    { find: "@", replacement: resolve(frontend, "src") },
    { find: /^vue$/, replacement: resolve(frontend, "node_modules/vue/dist/vue.runtime.esm-bundler.js") },
  ]},
  build: { outDir: output, emptyOutDir: true },
});
const graph = "generated/rmf-navigation.json";
await mkdir(resolve(output, "generated"), { recursive: true });
await copyFile(resolve(frontend, "public", graph), resolve(output, graph));
