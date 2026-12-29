// One check per invocation, serialized by the container launcher. The live
// symlink selects both the site and its private checkpoint in one rename.
import { cp, readFile, readlink, rename, rm, symlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { generate, readJSON } from "./generate.mjs";

async function coverage(origin) {
  const result = await readJSON(new URL("/", origin), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      query: "{ dataCoverage { lastSeededAt seededQuarterCount } }",
    }),
  });
  const value = result.data?.dataCoverage;
  if (result.errors || !Number.isFinite(Date.parse(value?.lastSeededAt)) ||
      !Number.isInteger(value.seededQuarterCount) || value.seededQuarterCount < 1)
    throw Error("Missing import checkpoint");
  return value;
}

export async function refresh(root, origin, render = generate) {
  const current = join(root, "current");
  const prior = JSON.parse(await readFile(join(current, "coverage.json"), "utf8"));
  const next = await coverage(origin);
  if (next.lastSeededAt === prior.lastSeededAt &&
      next.seededQuarterCount === prior.quarters.length) return "unchanged";
  if (!(Date.parse(next.lastSeededAt) > Date.parse(prior.lastSeededAt)) ||
      next.seededQuarterCount < prior.quarters.length)
    throw Error("Import checkpoint regressed");

  // The explorer is cached for five minutes. Never publish a stale response.
  const source = await readJSON(new URL("/explorer/v1.json", origin));
  const matches = (stamp) =>
    source.coverage.lastSeededAt === stamp.lastSeededAt &&
    source.coverage.quarters.length === stamp.seededQuarterCount;
  if (!matches(next)) return "waiting for explorer cache";
  if (!prior.quarters.every(q => source.coverage.quarters.includes(q)))
    throw Error("Missing previously published quarters");

  const slot = (await readlink(current)) === "a" ? "b" : "a";
  const dir = join(root, slot);
  const link = join(root, "pending");
  await rm(dir, { recursive: true, force: true });
  await cp(new URL("../dist-ssr/template/", import.meta.url), join(dir, "public"), { recursive: true });
  await render(join(dir, "public"), source);
  await writeFile(join(dir, "coverage.json"), JSON.stringify(source.coverage));
  if (!matches(await coverage(origin))) return "newer import pending";
  await rm(link, { force: true });
  await symlink(slot, link);
  await rename(link, current);
  return "published " + next.lastSeededAt;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    console.log("Page refresh:", await refresh("/srv/site", process.env.REFRESH_API_ORIGIN));
  } catch (error) {
    console.error("Page refresh failed, retaining previous site:", error.message);
    process.exitCode = 1;
  }
}
