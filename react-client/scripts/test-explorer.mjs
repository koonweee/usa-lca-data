import assert from "node:assert/strict";
import { test } from "node:test";
import { build } from "vite";

// Use the same TypeScript bundler as the app without running an HTTP server.
const [{ output }] = await build({
  configFile: false,
  logLevel: "silent",
  build: {
    write: false,
    lib: { entry: "src/features/explorer/model.ts", formats: ["es"] },
  },
});
const {
  defaults,
  choices,
  decisionFY,
  profileLinks,
  prepareSnapshot,
  prepare,
  resultsFor,
  readFilters,
  searchString,
  csvText,
} = await import(
  "data:text/javascript;base64," +
    Buffer.from(output[0].code).toString("base64")
);
const row = {
  id: "a",
  name: "Example",
  city: "Seattle",
  state: "WA",
  from: "50.25",
  unit: "Hour",
  filed: "2025-09-18",
  decision: "2025-10-01",
  title: "Engineer",
  status: "Certified",
};
const data = [
  row,
  { ...row, id: "b", unit: "Year", from: "120000" },
  { ...row, id: "c", from: null },
  { ...row, id: "d", name: "Example West", status: "Denied" },
  {
    ...row,
    id: "e",
    city: "Portland",
    state: "OR",
    from: "5000",
    unit: "Month",
  },
].map(prepare);
test("decision FY changes October 1 independently of receipt", () => {
  assert.equal(decisionFY("2025-09-30"), 2025);
  assert.equal(data[0].fy, "2026");
  assert.equal(
    resultsFor(data, { ...defaults, year: "2025" }).results.length,
    0,
  );
});
test("filter before grouping, keep names separate and exclude unknown wages from median", () => {
  const { employers, filings } = resultsFor(data, {
    ...defaults,
    where: "Washington",
    q: "example engineer",
    minimum: "2",
  });
  assert.equal(employers.length, 1);
  assert.equal(filings.length, 3);
  assert.equal(employers[0].wageCount, 2);
  assert.equal(employers[0].salary, (50.25 * 2080 + 120000) / 2);
  assert.equal(
    resultsFor(data, {
      ...defaults,
      where: "WA",
      salary: "100000",
      status: "Certified",
    }).filings.length,
    2,
  );
  assert.equal(data[4].salary, 60000);
});
test("shareable URLs round-trip and discard invalid sort and page", () => {
  const f = {
    ...defaults,
    q: "A & B",
    where: "Seattle, WA",
    page: 2,
    order: "salary",
    view: "filings",
  };
  assert.deepEqual(readFilters(searchString(f)), f);
  assert.deepEqual(
    readFilters("?order=constructor&page=-2&status=unknown"),
    defaults,
  );
});
test("CSV covers all matching pages in sorted order and escapes spreadsheet input", () => {
  const rows = Array.from({ length: 25 }, (_, i) =>
    prepare({
      ...row,
      id: String(i),
      name: '=Example "Inc"',
      from: String(i + 1),
    }),
  );
  const { results } = resultsFor(rows, {
    ...defaults,
    view: "filings",
    page: 2,
    order: "salary",
  });
  const csv = csvText(results, false).split("\r\n");
  assert.equal(csv.length, 26);
  assert.ok(csv[1].startsWith('"24",'));
  assert.ok(csv[1].includes(`"'=Example ""Inc"""`));
  assert.ok(csv[25].startsWith('"0",'));
});
test("suspect units retain the reported offer and case without distorting salary", () => {
  const suspect = prepare({ ...row, from: "155000" });
  assert.equal(suspect.reviewUnit, true);
  assert.equal(suspect.salary, null);
  const { employers } = resultsFor([suspect, data[0]], defaults);
  assert.equal(employers[0].count, 2);
  assert.equal(employers[0].salary, 50.25 * 2080);
  assert.ok(csvText([suspect], false).includes('"155000"'));
});
test("purpose filters keep zero and missing values distinct", () => {
  const cases = [
    prepare({
      ...row,
      id: "z",
      fullTime: false,
      newEmployment: 1,
      changeEmployer: 0,
      decision: null,
    }),
    prepare({
      ...row,
      id: "y",
      fullTime: true,
      newEmployment: 0,
      changeEmployer: 2,
    }),
    prepare({ ...row, id: "x", fullTime: null, newEmployment: null }),
  ];
  const filtered = resultsFor(
    cases,
    readFilters("?intent=newEmployment&year=unknown"),
  );
  assert.equal(filtered.filings.length, 1);
  assert.equal(filtered.filings[0].salary, null);
  assert.equal(
    resultsFor(cases, readFilters("?intent=changeEmployer")).filings[0].id,
    "y",
  );
});
test("Year is the only date filter and old schedule links cannot hide results", () => {
  const filters = choices(["2026"]);
  assert.equal(filters.year.label, "Year");
  assert.equal(filters.year.reset, "All years");
  assert.equal("schedule" in filters, false);
  assert.deepEqual(readFilters("?schedule=part"), defaults);
  assert.equal(
    searchString(readFilters("?schedule=full&year=2026")),
    "?year=2026",
  );
});
test("publish only substantial profiles and reject ambiguous paths", () => {
  assert.deepEqual(
    profileLinks([
      { name: "A & B, Inc.", count: 10 },
      { name: "C", count: 9 },
    ]),
    [{ name: "A & B, Inc.", path: "/employers/a-b-inc" }],
  );
  assert.throws(
    () =>
      profileLinks([
        { name: "A & B", count: 10 },
        { name: "A B", count: 11 },
      ]),
    /Ambiguous/,
  );
});
test("require a populated release before replacing public pages", () => {
  assert.throws(
    () => prepareSnapshot({ records: [], coverage: { quarters: [] } }),
    /Incomplete/,
  );
});
