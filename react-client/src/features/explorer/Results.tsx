import { Fragment } from "react";
import {
  ArrowDownWideNarrow,
  ChevronLeft,
  ChevronRight,
  Search,
} from "lucide-react";
import {
  pageSize,
  num,
  money,
  filingPay,
  date,
  statuses,
  defaults,
  type Filters,
  type Result,
} from "./model";
import Logo from "./Logo";

type Props = {
  results: Result[];
  paths: Map<string, string>;
  total?: number;
  ready: boolean;
  filters: Filters;
  change: (patch: Partial<Filters>) => void;
  open: (row: Result) => void;
};

export default function Results({
  results,
  total = results.length,
  paths,
  ready,
  filters,
  change,
  open,
}: Props) {
  const employers = filters.view === "employers";
  const pages = Math.ceil(total / pageSize);
  const page = Math.min(pages, filters.page);
  const start = (page - 1) * pageSize;
  const numbers = [...new Set([1, page - 1, page, page + 1, pages])].filter(
    (n) => n > 0 && n <= pages,
  );
  function heading(label: string, order: string) {
    return (
      <button
        aria-label={"Sort by " + label.toLowerCase()}
        aria-pressed={filters.order === order}
        onClick={() => change({ order })}
      >
        {label}
        {filters.order === order && <ArrowDownWideNarrow size={15} />}
      </button>
    );
  }
  if (!results.length)
    return (
      <div className="empty">
        <Search size={28} />
        <h2>No matching filings</h2>
        <p>Try a broader job title, a different location or fewer filters.</p>
        <button
          className="primary"
          onClick={() =>
            change({ ...defaults, view: filters.view, order: filters.order })
          }
        >
          Clear all filters
        </button>
      </div>
    );
  return (
    <>
      <div className={"table " + (employers ? "companies" : "cases")}>
        <div className="row thead">
          <div>{heading("Employer", "name")}</div>
          <div>{employers ? heading("Filings", "count") : "Job title"}</div>
          <div>{heading(employers ? "Median salary" : "Pay", "salary")}</div>
          <div>{employers ? "Top job title" : "Case status"}</div>
          <div>{heading(employers ? "Last filed" : "Filed", "filed")}</div>
        </div>
        {results.slice(start, start + pageSize).map((r) => {
          const company = "items" in r;
          const path = company && paths.get(r.name);
          const location = company ? r.places[0]?.value : r.place;
          const title = company ? r.roles[0].value : r.job;
          const job = (
            <div className="job" title={title}>
              {title}
            </div>
          );
          return (
            <div className="row entry" key={company ? r.name : r.id}>
              <div className="identity">
                <Logo logoKey={r.organization?.logoKey} name={r.name} />
                <div>
                  {path ? (
                    <a
                      className="name"
                      href={path}
                      onClick={(e) => {
                        if (
                          !ready ||
                          e.metaKey ||
                          e.ctrlKey ||
                          e.altKey ||
                          e.shiftKey ||
                          e.button
                        )
                          return;
                        e.preventDefault();
                        open(r);
                      }}
                    >
                      {r.name}
                    </a>
                  ) : (
                    <button
                      className="name"
                      disabled={!ready}
                      onClick={() => open(r)}
                    >
                      {r.name}
                      {!company && (
                        <span className="sr">
                          {" "}
                          {r.job} {r.id}
                        </span>
                      )}
                    </button>
                  )}
                  <div className="loc">
                    <span>{location || "Worksite unknown"}</span>
                    {company && r.places.length > 1 && (
                      <span className="more">+{r.places.length - 1}</span>
                    )}
                  </div>
                </div>
              </div>
              {company ? (
                <div className="count">
                  <strong>{num(r.count)}</strong>
                  <span className="mobile">
                    {" "}
                    {r.count === 1 ? "filing" : "filings"}
                  </span>
                </div>
              ) : (
                job
              )}
              <div className="pay">
                {company ? money(r.salary) : filingPay(r)}
                {r.salary !== null && (
                  <span className="mobile"> {company ? "median" : "/yr"}</span>
                )}
              </div>
              {company ? (
                job
              ) : (
                <div className="status">
                  <span className={r.status}>{statuses[r.status]}</span>
                </div>
              )}
              <div className="filed">{date(r.filed)}</div>
            </div>
          );
        })}
      </div>
      <div id="pages" aria-live="polite">
        <span>
          {num(start + 1)}–{num(Math.min(start + pageSize, total))} of{" "}
          {num(total)} {total === 1 ? filters.view.slice(0, -1) : filters.view}
        </span>
        {pages > 1 && (
          <div>
            <button
              aria-label="Previous page"
              disabled={page === 1}
              onClick={() => change({ page: page - 1 })}
            >
              <ChevronLeft size={18} />
            </button>
            {numbers.map((n, i) => (
              <Fragment key={n}>
                {i > 0 && n - numbers[i - 1] > 1 && <span>…</span>}
                <button
                  aria-current={n === page ? "page" : undefined}
                  onClick={() => change({ page: n })}
                >
                  {n}
                </button>
              </Fragment>
            ))}
            <button
              aria-label="Next page"
              disabled={page === pages}
              onClick={() => change({ page: page + 1 })}
            >
              <ChevronRight size={18} />
            </button>
          </div>
        )}
      </div>
    </>
  );
}
