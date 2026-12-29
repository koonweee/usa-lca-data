import type { Organization } from "./brands";
export const states = Object.fromEntries(
  "AL Alabama|AK Alaska|AZ Arizona|AR Arkansas|CA California|CO Colorado|CT Connecticut|DE Delaware|DC District of Columbia|FL Florida|GA Georgia|HI Hawaii|ID Idaho|IL Illinois|IN Indiana|IA Iowa|KS Kansas|KY Kentucky|LA Louisiana|ME Maine|MD Maryland|MA Massachusetts|MI Michigan|MN Minnesota|MS Mississippi|MO Missouri|MT Montana|NE Nebraska|NV Nevada|NH New Hampshire|NJ New Jersey|NM New Mexico|NY New York|NC North Carolina|ND North Dakota|OH Ohio|OK Oklahoma|OR Oregon|PA Pennsylvania|RI Rhode Island|SC South Carolina|SD South Dakota|TN Tennessee|TX Texas|UT Utah|VT Vermont|VA Virginia|WA Washington|WV West Virginia|WI Wisconsin|WY Wyoming|PR Puerto Rico|GU Guam"
    .split("|")
    .map((s) => [s.slice(0, 2), s.slice(3)]),
);
export const statuses = {
  Certified: "Certified",
  Certified___Withdrawn: "Certified then withdrawn",
  Withdrawn: "Withdrawn",
  Denied: "Denied",
};
const units = { Year: 1, Month: 12, Week: 52, Bi_Weekly: 26, Hour: 2080 };
export const normalize = (v: unknown) =>
  String(v || "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
export function titleCase(s: string) {
  if (!s || s !== s.toUpperCase()) return s;
  return s
    .toLowerCase()
    .replace(/\b[a-z]+/g, (w) =>
      /^(iii?|iv|vi?|ii|it|ai|ux|ui|us|ml|ny|nyc|dc|hr|vp|avp|r&d|fpga|api|sql|qa|sap|gis|sen|usa|cpa|sde|ios|svp|cto|ceo|aws)$/.test(
        w,
      )
        ? w.toUpperCase()
        : w[0].toUpperCase() + w.slice(1),
    );
}
export type FilingData = {
  id: string;
  name: string;
  title: string | null;
  occupation: string;
  city: string | null;
  state: string | null;
  release: string | null;
  sourceRow: number | null;
  fullTime: boolean | null;
  originalCert: string | null;
  flags: string[];
  organizationId: string | null;
  organization?: Organization;
  totalPositions: number | null;
  newEmployment: number | null;
  changeEmployer: number | null;
  continuedEmployment: number | null;
  amendedPetition: number | null;
  newConcurrentEmployment: number | null;
  changePreviousEmployment: number | null;
  from: string | null;
  to: string | null;
  unit: keyof typeof units | null;
  filed: string;
  decision: string | null;
  start: string;
  status: keyof typeof statuses;
};
export type Coverage = { quarters: string[]; lastSeededAt: string | null };
export type Snapshot = {
  organizations: Record<string, Organization>;
  records: FilingData[];
  coverage: Coverage;
};
export const decisionFY = (iso: string) =>
  Number(iso.slice(0, 4)) + Number(iso.slice(5, 7) >= "10");
export function prepare(r: FilingData) {
  const { name, id, state, unit } = r;
  let city = (r.city || "").trim().replace(/\s+/g, " ").replace(/,\s*$/, "");
  if (state && city.toUpperCase().endsWith(", " + state))
    city = city.slice(0, -4);
  if (state === "NY" && /^(new york city|nyc)$/i.test(city)) city = "New York";
  city = titleCase(city.toUpperCase());
  const place = [city, state].filter(Boolean).join(", ");
  const job = titleCase(
    (r.title?.trim() || r.occupation || "Title unavailable").replace(
      /\s+/g,
      " ",
    ),
  );
  const alias =
    r.organization?.logoKey === "ey"
      ? "ey"
      : /^Boston Consulting/i.test(name)
        ? "bcg"
        : /^Pricewaterhouse/i.test(name)
          ? "pwc"
          : "";
  const wage = unit ? Number(r.from) * units[unit] : 0;
  const reviewUnit =
    r.flags?.includes("review-unit") ?? (unit !== "Year" && wage > 2_000_000);
  const partTimeHourly = r.fullTime === false && unit === "Hour";
  return {
    ...r,
    reviewUnit,
    city,
    place,
    job,
    fy: r.decision ? String(decisionFY(r.decision)) : "unknown",
    salary:
      !reviewUnit && !partTimeHourly && wage > 0 && Number.isFinite(wage)
        ? wage
        : null,
    haystack: normalize(
      [name, r.organization?.displayName, alias, job, id].join(" "),
    ),
    location: normalize(place),
  };
}
export type Filing = ReturnType<typeof prepare>;
export type Frequency = { value: string; count: number };
export function frequencies(
  rows: Filing[],
  field: "job" | "name" | "place" | "state" | "fy",
) {
  const groups = new Map<string, Frequency>();
  for (const row of rows) {
    const value = row[field];
    if (!value) continue;
    const key = normalize(value);
    const f = groups.get(key);
    if (f) f.count++;
    else groups.set(key, { value, count: 1 });
  }
  return [...groups.values()].sort(
    (a, b) => b.count - a.count || a.value.localeCompare(b.value),
  );
}
export function group(rows: Filing[]) {
  const groups = new Map<string, Filing[]>();
  for (const r of rows) {
    const items = groups.get(r.name);
    if (items) items.push(r);
    else groups.set(r.name, [r]);
  }
  return Array.from(groups, ([name, items]) => {
    const wages = items
      .flatMap((r) => (r.salary === null ? [] : [r.salary]))
      .sort((a, b) => a - b);
    const mid = wages.length >> 1;
    const salary = wages.length
      ? (wages[mid] + wages[(wages.length - 1) >> 1]) / 2
      : null;
    return {
      name,
      items,
      organization: items.every(
        (r) => r.organizationId === items[0].organizationId,
      )
        ? items[0].organization
        : undefined,
      salary,
      wageCount: wages.length,
      roles: frequencies(items, "job"),
      places: frequencies(items, "place"),
      filed: items[0].filed,
      count: items.length,
    };
  });
}
export type Employer = ReturnType<typeof group>[number];
export type Result = Filing | Employer;
export const defaults = {
  q: "",
  where: "",
  company: "",
  year: "",
  salary: "",
  minimum: "",
  intent: "",
  status: "",
  view: "employers",
  order: "count",
  page: 1,
};
export type Filters = typeof defaults;
export const sorts: Record<string, string> = {
  count: "Most filings",
  filed: "Most recent",
  salary: "Highest salary",
  name: "Employer A–Z",
};
export function choices(
  years: string[],
): Record<
  "year" | "salary" | "status" | "minimum" | "intent",
  { label: string; reset: string; options: Record<string, string> }
> {
  return {
    year: {
      label: "Year",
      reset: "All years",
      options: Object.fromEntries(
        years.map((y) => [y, y === "unknown" ? "Unknown year" : "FY" + y]),
      ),
    },
    salary: {
      label: "Salary",
      reset: "Any annual salary",
      options: Object.fromEntries(
        [50, 75, 100, 125, 150, 175, 200, 250, 300].map((n) => [
          n * 1000,
          "$" + n + "k+",
        ]),
      ),
    },
    status: {
      label: "Case status",
      reset: "All case statuses",
      options: statuses,
    },
    intent: {
      label: "Filing purpose",
      reset: "All purposes",
      options: {
        newEmployment: "New employment",
        changeEmployer: "Change of employer",
        continuedEmployment: "Continuation",
        amendedPetition: "Amendment",
        newConcurrentEmployment: "Concurrent employment",
        changePreviousEmployment: "Change in employment",
      },
    },
    minimum: {
      label: "Min. filings",
      reset: "Any filing count",
      options: Object.fromEntries(
        [2, 5, 10, 25, 50, 100].map((n) => [n, n + "+ filings"]),
      ),
    },
  };
}
export type FilterKey = keyof ReturnType<typeof choices>;
export function readFilters(search: string) {
  const params = new URLSearchParams(search);
  const obj = { ...defaults };
  for (const k of ["q", "where", "company"] as const)
    obj[k] = (params.get(k) || "").slice(
      0,
      k === "q" ? 150 : k === "where" ? 80 : 500,
    );
  const menus = choices([]);
  for (const k of ["minimum", "salary", "status", "intent"] as const) {
    const value = params.get(k) || "";
    if (Object.prototype.hasOwnProperty.call(menus[k].options, value))
      obj[k] = value;
  }
  const year = params.get("year") || "";
  if (year === "unknown" || /^\d{4}$/.test(year)) obj.year = year;
  if (params.get("view") === "filings") {
    obj.view = "filings";
    obj.order = "filed";
  }
  const order = params.get("order") || "";
  if (
    Object.prototype.hasOwnProperty.call(sorts, order) &&
    !(order === "count" && obj.view === "filings")
  )
    obj.order = order;
  const page = Number(params.get("page"));
  if (Number.isSafeInteger(page) && page > 0) obj.page = page;
  return obj;
}
export function searchString(filters: Filters) {
  const params = new URLSearchParams();
  for (const k of Object.keys(filters) as (keyof Filters)[])
    if (filters[k] !== defaults[k]) params.set(k, String(filters[k]));
  return params.toString() ? "?" + params : "";
}
type Intent =
  | "newEmployment"
  | "changeEmployer"
  | "continuedEmployment"
  | "amendedPetition"
  | "newConcurrentEmployment"
  | "changePreviousEmployment";
export const scheduleLabel = (value: boolean | null) =>
  value == null ? "Unreported" : value ? "Full-time" : "Part-time";
export function queryRows(rows: Filing[], s: Filters) {
  const words = normalize(s.q).split(" ");
  const loc = normalize(s.where);
  const code = Object.keys(states).find(
    (k) => normalize(k) === loc || normalize(states[k]) === loc,
  );
  return rows.filter(
    (r) =>
      (!s.company || r.name === s.company) &&
      (!s.year || r.fy === s.year) &&
      (!s.status || r.status === s.status) &&
      (!s.intent || (r[s.intent as Intent] ?? 0) > 0) &&
      (!s.salary || (r.salary !== null && r.salary >= Number(s.salary))) &&
      (!loc ||
        (code
          ? r.state === code
          : loc.includes(",")
            ? r.location === loc
            : r.location.includes(loc))) &&
      words.every((w) => r.haystack.includes(w)),
  );
}
export function resultsFor(records: Filing[], s: Filters) {
  const hits = queryRows(records, s);
  const employers = group(hits).filter((c) => c.count >= Number(s.minimum));
  const filings = s.minimum ? employers.flatMap((c) => c.items) : hits;
  const results: Result[] =
    s.view === "employers" ? [...employers] : [...filings];
  results.sort(
    (a, b) =>
      (s.order === "count" && "count" in a && "count" in b
        ? b.count - a.count
        : s.order === "salary"
          ? (b.salary || 0) - (a.salary || 0)
          : s.order === "name"
            ? a.name.localeCompare(b.name)
            : 0) ||
      b.filed.localeCompare(a.filed) ||
      a.name.localeCompare(b.name) ||
      ("id" in a && "id" in b ? b.id.localeCompare(a.id) : 0),
  );
  return { employers, filings, results };
}
export const num = (n: number) => n.toLocaleString("en-US");
export const money = (value: number | string | null) =>
  value === null
    ? "—"
    : "$" +
      Number(value).toLocaleString("en-US", {
        minimumFractionDigits: Number.isInteger(Number(value)) ? 0 : 2,
        maximumFractionDigits: 2,
      });
export const filingPay = (r: Filing) =>
  r.fullTime === false && r.unit === "Hour" && r.from && !r.reviewUnit
    ? money(r.from) + " /hr"
    : money(r.salary);
export const date = (iso: string) =>
  new Date(iso.slice(0, 10) + "T12:00Z").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
export function csvText(results: Result[], employers: boolean) {
  const header = employers
    ? [
        "Employer",
        "Filings",
        "Median annualized lower wage (USD)",
        "Top job title",
        "Top worksite",
        "Last filed",
      ]
    : [
        "Case",
        "Employer",
        "Job title",
        "City",
        "State",
        "Disclosure release",
        "Workbook row",
        "Schedule",
        "Positions",
        "New employment",
        "Change of employer",
        "Continuation",
        "Amendment",
        "Concurrent employment",
        "Change in employment",
        "Original certification",
        "Review flags",
        "Offered from (USD)",
        "Offered to (USD)",
        "Pay unit",
        "Review unit",
        "Annualized lower wage (USD)",
        "Status",
        "Filed",
        "Decision",
        "Decision fiscal year",
        "Start",
      ];
  const rows = results.map((r) =>
    "items" in r
      ? [
          r.name,
          r.count,
          r.salary,
          r.roles[0]?.value,
          r.places[0]?.value,
          r.filed,
        ]
      : [
          r.id,
          r.name,
          r.title,
          r.city,
          r.state,
          r.release,
          r.sourceRow,
          scheduleLabel(r.fullTime),
          r.totalPositions,
          r.newEmployment,
          r.changeEmployer,
          r.continuedEmployment,
          r.amendedPetition,
          r.newConcurrentEmployment,
          r.changePreviousEmployment,
          r.originalCert,
          r.flags?.join("|"),
          r.from,
          r.to,
          r.unit,
          r.reviewUnit ? "Yes" : "",
          r.salary,
          statuses[r.status],
          r.filed,
          r.decision,
          r.fy,
          r.start,
        ],
  );
  return [header, ...rows]
    .map((row) =>
      row
        .map((v) => {
          const text = String(v ?? "");
          return (
            '"' +
            (/^\s*[=+@-]/.test(text) ? "'" : "") +
            text.replace(/"/g, '""') +
            '"'
          );
        })
        .join(","),
    )
    .join("\r\n");
}

export const pageSize = 20;
export type ProfileLink = { name: string; path: string };
export type FirstPage = {
  rows: Employer[];
  total: number;
  years: string[];
  profiles: ProfileLink[];
};

export function prepareSnapshot({
  records,
  coverage,
  organizations,
}: Snapshot) {
  if (!records?.length || !coverage?.quarters?.length || !organizations)
    throw Error("Incomplete explorer snapshot");
  return {
    records: records.map((r) =>
      prepare({
        ...r,
        organization: r.organizationId
          ? organizations[r.organizationId]
          : undefined,
      }),
    ),
    coverage,
  };
}

export function profileLinks(employers: Employer[]) {
  const used = new Set<string>();
  return employers
    .filter((c) => c.count >= 10)
    .map(({ name }) => {
      const slug = name
        .normalize("NFKD")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      if (!slug || used.has(slug))
        throw Error("Ambiguous employer URL for " + name);
      used.add(slug);
      return { name, path: "/employers/" + slug };
    });
}

export function coverageLabel(quarters: string[]) {
  const index = (q: string) => Number(q.slice(2, 6)) * 4 + Number(q.slice(-1));
  const consecutive = quarters.every(
    (q, i) => !i || index(q) === index(quarters[i - 1]) + 1,
  );
  return quarters.length > 1 && consecutive
    ? quarters[0] + " – " + quarters[quarters.length - 1]
    : quarters.join(", ");
}
