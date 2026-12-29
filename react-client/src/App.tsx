import { PageFooter } from "@/components/layout/page-footer";
import { useEffect, useState, useMemo } from "react";
import SiteHeader from "@/components/SiteHeader";
import Search from "./features/explorer/Search";
import Controls from "./features/explorer/Controls";
import Results from "./features/explorer/Results";
import Drawer, { type Panel } from "./features/explorer/Drawer";
import {
  type Snapshot,
  type Filters,
  type Filing,
  prepareSnapshot,
  type FirstPage,
  readFilters,
  resultsFor,
  searchString,
} from "./features/explorer/model";

const endpoint =
  import.meta.env.VITE_EXPLORER_URL ||
  (import.meta.env.PROD
    ? "https://graphql.h1b1.work/explorer/v1.json"
    : "http://localhost:4000/explorer/v1.json");
const empty: Filing[] = [];
export default function App({ initial }: { initial?: FirstPage }) {
  const [filters, setFilters] = useState(() =>
    readFilters(initial ? "" : location.search),
  );
  const [draft, setDraft] = useState({ q: filters.q, where: filters.where });
  const [data, setData] = useState<{
    records: Filing[];
    coverage: Snapshot["coverage"];
  }>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [panel, open] = useState<Panel | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    let active = true;
    fetch(endpoint, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw Error("Unable to load explorer");
        const prepared = prepareSnapshot(await response.json());
        if (active) setData(prepared);
      })
      .catch(() => {
        if (active) setFailed(true);
      })
      .finally(() => clearTimeout(timer));
    return () => {
      active = false;
      controller.abort();
      clearTimeout(timer);
    };
  }, [attempt]);
  useEffect(() => {
    function restore() {
      const f = readFilters(location.search);
      setFilters(f);
      setDraft({ q: f.q, where: f.where });
      open(null);
    }
    if (initial && location.search) restore();
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, [initial]);
  function change(patch: Partial<Filters>) {
    const next = { ...filters, page: 1, ...patch };
    const url = searchString(next);
    if (location.search !== url)
      history.pushState(null, "", location.pathname + url);
    setFilters(next);
    open(null);
    if ("q" in patch || "where" in patch)
      setDraft({ q: next.q, where: next.where });
    if (patch.page || patch.company)
      document.getElementById("results")?.scrollIntoView();
  }
  const records = data?.records || empty;
  const years = useMemo(
    () => [...new Set(records.map((r) => r.fy))].sort(),
    [records],
  );
  const { employers, results } = useMemo(
    () => resultsFor(records, filters),
    [records, filters],
  );
  const preview = !data && !searchString(filters) ? initial : undefined;
  const paths = useMemo(
    () => new Map(initial?.profiles.map((p) => [p.name, p.path])),
    [initial],
  );
  return (
    <>
      <SiteHeader guideUrl={"/how" + searchString(filters)} />
      <main>
        <Search
          filters={filters}
          records={records}
          draft={draft}
          onDraft={(patch) => setDraft((prev) => ({ ...prev, ...patch }))}
          submit={(values) => change({ ...values, company: "" })}
        />
        <section
          className="wrap results"
          id="results"
          aria-label="Search results"
        >
          <div className="toolbar">
            <div className="tabs" role="group" aria-label="Result type">
              <button
                aria-pressed={filters.view === "employers"}
                onClick={() => change({ view: "employers", order: "count" })}
              >
                Employers
              </button>
              <button
                aria-pressed={filters.view === "filings"}
                onClick={() => change({ view: "filings", order: "filed" })}
              >
                Filings
              </button>
            </div>
          </div>
          <Controls
            filters={filters}
            results={results}
            total={preview?.total}
            years={preview?.years || years}
            change={change}
          />
          {(data || preview) && (
            <Results
              results={preview?.rows || results}
              paths={paths}
              total={preview?.total}
              ready={!!data}
              filters={filters}
              open={open}
              change={change}
            />
          )}
          {failed ? (
            <div className="empty" role="alert">
              <p>We couldn’t load the filings. Try again in a few seconds.</p>
              <button
                className="primary"
                onClick={() => {
                  setFailed(false);
                  setAttempt((n) => n + 1);
                }}
              >
                Retry
              </button>
            </div>
          ) : (
            !data && !preview && <p role="status">Loading filings…</p>
          )}
        </section>
      </main>
      <PageFooter
        coverage={
          <button disabled={!data} onClick={() => open("about")}>
            About the data
          </button>
        }
      />
      {panel && data && (
        <Drawer
          panel={panel}
          paths={paths}
          open={open}
          employers={employers}
          coverage={data.coverage}
          years={filters.year ? [filters.year] : years}
          viewAll={(company) =>
            change({ company, view: "filings", order: "filed" })
          }
        />
      )}
    </>
  );
}
