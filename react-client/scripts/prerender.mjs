// Build the private renderer and keep a clean copy of the Vite templates for refreshes.
import { cp, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { build, loadEnv } from "vite";
import { generate, readJSON } from "./generate.mjs";

const env = loadEnv("production", process.cwd(), "VITE_");
const endpoint =
  env.VITE_EXPLORER_URL || "https://graphql.h1b1.work/explorer/v1.json";
const source = process.env.EXPLORER_FILE
  ? JSON.parse(await readFile(process.env.EXPLORER_FILE, "utf8"))
  : await readJSON(endpoint);

await build({
  configFile: false,
  resolve: { alias: { "@": resolve("src") } },
  esbuild: { jsx: "automatic" },
  ssr: { noExternal: true },
  build: {
    ssr: "src/pages-server.tsx",
    outDir: "dist-ssr",
    copyPublicDir: false,
    rollupOptions: { output: { entryFileNames: "pages-server.mjs" } },
  },
});
await cp("dist", "dist-ssr/template", { recursive: true });
await generate("dist", source);
await writeFile("dist-ssr/coverage.json", JSON.stringify(source.coverage));
