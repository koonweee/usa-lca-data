// Integration test for the production renderer. Run after npm run build.
// Serve a synthetic release on loopback only. Never touch the real site.
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, readlink, rm, symlink, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { refresh } from "./refresh.mjs";

test("only publish complete, fresh, verified generations", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "refresh-"));
  const first = "2026-01-01T00:00:00.000Z";
  const second = "2026-02-01T00:00:00.000Z";
  const third = "2026-03-01T00:00:00.000Z";
  const current = join(root, "current");
  const coverage = { lastSeededAt: first, quarters: ["FY2026 Q1"] };
  const live = { lastSeededAt: first, seededQuarterCount: 1 };
  const rows = Array.from({ length: 10 }, (_, i) => ({
    id: String(i), name: "Sample", title: "Designer", state: "NY",
    city: "New York", filed: "2025-10-01", decision: "2025-10-15",
    from: "100000", unit: "Year", status: "Certified",
  }));
  let reads = 0;
  let records = [];
  let duringRead;
  const api = createServer((req, res) => {
    if (req.method === "POST") {
      res.end(JSON.stringify({ data: { dataCoverage: live } }));
    } else {
      reads++;
      res.end(JSON.stringify({ coverage, records, organizations: {} }));
      duringRead?.();
    }
  });
  t.after(async () => {
    api.close();
    await rm(root, { recursive: true, force: true });
  });
  await new Promise(resolve => api.listen(0, "127.0.0.1", resolve));
  const run = () => refresh(root, "http://127.0.0.1:" + api.address().port);
  await mkdir(join(root, "initial"));
  await writeFile(join(root, "initial/coverage.json"), JSON.stringify(coverage));
  await symlink("initial", current);
  assert.equal(await run(), "unchanged");
  assert.equal(reads, 0);
  live.lastSeededAt = second;
  assert.match(await run(), /cache/);
  coverage.lastSeededAt = second;
  await assert.rejects(run, /Incomplete explorer snapshot/);
  assert.equal(await readlink(current), "initial");
  records = rows;
  assert.equal(await run(), "published " + second);
  const sitemap = () => readFile(join(current, "public/sitemap.xml"), "utf8");
  assert.match(await sitemap(), /employers\/sample/);
  assert.equal(await run(), "unchanged");
  live.lastSeededAt = first;
  await assert.rejects(run, /regressed/);
  live.lastSeededAt = coverage.lastSeededAt = third;
  live.seededQuarterCount++;
  coverage.quarters.push("FY2026 Q2");
  records = rows.slice(1);
  duringRead = () => { live.lastSeededAt = "2026-04-01T00:00:00.000Z"; };
  assert.match(await run(), /newer import/);
  assert.match(await sitemap(), /employers\/sample/);
  coverage.lastSeededAt = live.lastSeededAt;
  assert.match(await run(), /published/);
  assert.doesNotMatch(await sitemap(), /employers\/sample/);
  assert.equal(await readlink(current), "b");
});
