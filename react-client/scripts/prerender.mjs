import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { build, loadEnv } from "vite";

import { renderPages } from "./render.mjs";
const env = loadEnv("production", process.cwd(), "VITE_");
const endpoint =
  env.VITE_EXPLORER_URL || "https://graphql.h1b1.work/explorer/v1.json";
async function snapshot() {
  if (process.env.EXPLORER_FILE)
    return JSON.parse(await readFile(process.env.EXPLORER_FILE, "utf8"));
  const response = await fetch(endpoint, {
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) throw Error("Explorer returned HTTP " + response.status);
  return response.json();
}
const source = await snapshot();
// Compile the server tree without opening Vite sockets or shipping server code.
await build({
  configFile: false,
  resolve: { alias: { "@": resolve("src") } },
  esbuild: { jsx: "automatic" },
  build: {
    ssr: "src/pages-server.tsx",
    outDir: "dist-ssr",
    copyPublicDir: false,
  },
});
const { pages } = await import("../dist-ssr/pages-server.js");
const main = await readFile("dist/index.html", "utf8");
const how = await readFile("dist/how/index.html", "utf8");
const rendered = renderPages(pages(source), main, how);
await mkdir("dist/employers", { recursive: true });
const files = new Map([
  ["/", "index.html"],
  ["/how", "how/index.html"],
  ["/sitemap.xml", "sitemap.xml"],
]);
for (const [path, html] of rendered) {
  const file = files.get(path) || path.slice(1) + ".html";
  await writeFile("dist/" + file, html);
}
console.log("Prerendered", rendered.size - 1, "pages and sitemap");
