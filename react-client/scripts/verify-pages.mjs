import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

export async function verifyPages(dir) {
  const sitemap = await readFile(dir + "/sitemap.xml", "utf8");
  const urls = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
  const origin = "https://h1b1.work";
  const paths = new Set(urls.map((url) => new URL(url).pathname));
  assert.equal(paths.size, urls.length);
  assert(paths.has("/") && paths.has("/how"));
  const home = await readFile(dir + "/index.html", "utf8");
  const initial = JSON.parse(
    home.match(/id="initial-data" type="application\/json">([^<]+)/)[1],
  );
  assert.equal(paths.size, initial.profiles.length + 2);
  assert.equal(
    (home.match(/class="row entry"/g) || []).length,
    Math.min(initial.total, 20),
  );
  assert(home.includes('name="google-site-verification"'));
  assert(initial.rows.every((r) => r.items.length === 0));
  const links = new Map();
  for (const path of paths) {
    const file =
      path === "/"
        ? "/index.html"
        : path === "/how"
          ? "/how/index.html"
          : path + ".html";
    const html = await readFile(dir + file, "utf8");
    assert(urls.includes(origin + path));
    assert(html.includes('rel="canonical" href="' + origin + path + '"'), path);
    assert(
      html.includes('property="og:url" content="' + origin + path + '"'),
      path,
    );
    const card = path === "/how" ? "guide" : "social";
    const image = origin + "/" + card + "-card.png?v=skyline2";
    assert(html.includes('property="og:image" content="' + image + '"'), path);
    assert(html.includes('name="twitter:image" content="' + image + '"'), path);
    assert.equal((html.match(/<h1>/g) || []).length, 1, path);
    const schema = JSON.parse(
      html.match(/type="application\/ld\+json">([^<]+)/)[1],
    );
    assert.equal(schema["@type"], path === "/" ? "WebSite" : "BreadcrumbList");
    if (path !== "/")
      assert.equal(schema.itemListElement.at(-1).item, origin + path);
    const destinations = [];
    for (const [, link] of html.matchAll(/<a\b[^>]*?\bhref="(\/employers\/[^"]+)"/g)) {
      assert(paths.has(link), link);
      destinations.push(link);
    }
    links.set(path, destinations);
    if (path.startsWith("/employers/")) {
      assert(!html.includes('type="module"'));
      assert(html.includes("Latest filings") && html.includes("Median salary"));
    }
  }
  // All profiles must remain discoverable without opening a drawer or running JS.
  const reachable = new Set(["/", "/how"]);
  for (const page of reachable) {
    for (const link of links.get(page)) reachable.add(link);
  }
  assert.deepEqual(reachable, paths, "Unreachable employer profile");
  for (const name of ["social", "guide"]) {
    const png = await readFile(dir + "/" + name + "-card.png");
    assert.equal(png.readUInt32BE(16), 1200);
    assert.equal(png.readUInt32BE(20), 630);
  }
  console.log("Verified", paths.size, "canonical pages and both social previews");
}
