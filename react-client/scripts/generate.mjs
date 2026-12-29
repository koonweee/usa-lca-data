// Shared build and refresh path. Only write to an unpublished directory.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { renderPages } from "./render.mjs";
import { verifyPages } from "./verify-pages.mjs";

export async function readJSON(url, options) {
  const response = await fetch(url, {
    ...options,
    redirect: "error",
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) throw Error("API returned HTTP " + response.status);
  return response.json();
}

export async function generate(dir, source) {
  const { pages } = await import("../dist-ssr/pages-server.mjs");
  const main = await readFile(dir + "/index.html", "utf8");
  const how = await readFile(dir + "/how/index.html", "utf8");
  const rendered = renderPages(pages(source), main, how);
  await mkdir(dir + "/employers", { recursive: true });
  for (const [path, html] of rendered) {
    const file = path === "/" ? "/index.html"
      : path === "/how" ? "/how/index.html"
      : path === "/sitemap.xml" ? path : path + ".html";
    await writeFile(dir + file, html);
  }
  await verifyPages(dir);
}
