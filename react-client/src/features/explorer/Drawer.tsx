import { useLayoutEffect, useRef } from "react";
import { ChevronRight, X } from "lucide-react";
import {
  type Result,
  type Employer,
  type Filing,
  type Frequency,
  type Coverage,
  coverageLabel,
  frequencies,
  statuses,
  scheduleLabel,
  num,
  money,
  filingPay,
  date,
  titleCase,
} from "./model";
import { careersSite } from "./brands";
import Logo from "./Logo";

export type Panel = "about" | Result;
type Props = {
  panel: Panel;
  paths: Map<string, string>;
  open: (panel: Panel | null) => void;
  employers: Employer[];
  years: string[];
  coverage: Coverage;
  viewAll: (company: string) => void;
};

function Top({
  heading,
  values,
  headingTag: Heading,
}: {
  heading: string;
  values: Frequency[];
  headingTag: "h2" | "h3";
}) {
  if (!values.length) return null;
  return (
    <section>
      <Heading>{heading}</Heading>
      {values.slice(0, 4).map(({ value, count }) => (
        <div key={value} className="stat">
          <span>{value}</span>
          <strong>{num(count)}</strong>
        </div>
      ))}
    </section>
  );
}
export function Profile({
  company: c,
  years,
  open,
  viewAll,
  profilePath,
}: { company: Employer; years: string[]; profilePath?: string } & Partial<
  Pick<Props, "open" | "viewAll">
>) {
  const Heading = open ? "h3" : "h2";
  const all = "/?view=filings&company=" + encodeURIComponent(c.name);
  const link = careersSite(c.organization);
  const target =
    link ||
    "https://www.google.com/search?q=" +
      encodeURIComponent(c.name + " careers USA");
  const history = new Map(
    frequencies(c.items, "fy").map(({ value, count }) => [value, count]),
  );
  const peak = Math.max(...history.values());
  return (
    <>
      <div className="top">
        <Logo logoKey={c.organization?.logoKey} name={c.name} />
        {open ? <h2 id="title">{c.name}</h2> : <h1>{c.name}</h1>}
      </div>
      <div className="buttons">
        <a
          className="primary"
          href={target}
          target="_blank"
          rel="noopener noreferrer"
        >
          {link ? "Visit careers site" : "Search for careers"}
        </a>
        {profilePath && (
          <a className="link" href={profilePath}>
            Full employer profile
          </a>
        )}
      </div>
      <p>
        {open && "Figures reflect your current filters. "}Median salary uses the
        annualized lower wage from {num(c.wageCount)}{" "}
        {c.wageCount === 1 ? "filing" : "filings"}.
      </p>
      <div className="metrics">
        <div>
          Filings<b>{num(c.count)}</b>
        </div>
        <div>
          Median salary<b>{money(c.salary)}</b>
        </div>
        <div>
          Last filed<b>{date(c.filed)}</b>
        </div>
      </div>
      <section>
        <Heading>Filings by fiscal year of decision</Heading>
        <div className="chart">
          {years.map((y) => {
            const n = history.get(y) || 0;
            return (
              <div key={y}>
                <b>{n}</b>
                <span style={{ height: (n * 65) / peak }} />
                {y}
              </div>
            );
          })}
        </div>
      </section>
      <Top headingTag={Heading} heading="Top job titles" values={c.roles} />
      <Top headingTag={Heading} heading="Top worksites" values={c.places} />
      <section>
        <Heading>Latest filings</Heading>
        {c.items.slice(0, 4).map((r) => {
          const summary = (
            <>
              <span>
                <strong>{r.job}</strong>
                <small>
                  {r.place || "Worksite unknown"} · {date(r.filed)}
                </small>
              </span>
              <b>{filingPay(r)}</b>
              <ChevronRight size={16} />
            </>
          );
          return open ? (
            <button className="recent" key={r.id} onClick={() => open(r)}>
              {summary}
            </button>
          ) : (
            <a
              className="recent"
              key={r.id}
              href={all + "&q=" + encodeURIComponent(r.id)}
            >
              {summary}
            </a>
          );
        })}
        {viewAll ? (
          <button className="link" onClick={() => viewAll(c.name)}>
            View all {num(c.count)} matching{" "}
            {c.count === 1 ? "filing" : "filings"}
          </button>
        ) : (
          <a className="link" href={all}>
            View all {num(c.count)} filings
          </a>
        )}
      </section>
    </>
  );
}
function Fields({ values }: { values: Record<string, string> }) {
  return (
    <dl>
      {Object.entries(values).map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}
function Detail({
  row: r,
  company,
  open,
}: {
  row: Filing;
  company?: Employer;
  open: Props["open"];
}) {
  const pay =
    r.from && r.unit
      ? money(r.from) +
        (r.to && r.to !== r.from ? " – " + money(r.to) : "") +
        " / " +
        (r.unit === "Bi_Weekly" ? "two weeks" : r.unit.toLowerCase())
      : "Unavailable";
  return (
    <>
      <div className="top">
        <Logo logoKey={r.organization?.logoKey} name={r.name} />
        <h2 id="title">{r.job}</h2>
      </div>
      {company && (
        <button className="link" onClick={() => open(company)}>
          {r.name}
        </button>
      )}
      <Fields
        values={{
          "Case number": r.id,
          "Case status": statuses[r.status],
          "Visa class": "H-1B1 Singapore",
          Worksite: r.place || "Unknown",
          Schedule: scheduleLabel(r.fullTime),
          Positions: String(r.totalPositions ?? "Unreported"),
          ...Object.fromEntries(
            Object.entries({
              "New employment": r.newEmployment,
              "Change of employer": r.changeEmployer,
              Continuation: r.continuedEmployment,
              Amendment: r.amendedPetition,
              "Concurrent employment": r.newConcurrentEmployment,
              "Change in employment": r.changePreviousEmployment,
            })
              .filter(([, n]) => n && n > 0)
              .map(([label, n]) => [label, String(n)]),
          ),
          "Wage offered": pay,
          "Annualized minimum": money(r.salary),
          Received: date(r.filed),
          ...(r.originalCert
            ? { "Originally certified": date(r.originalCert) }
            : {}),
          "Recorded decision": r.decision
            ? date(r.decision) + " · FY" + r.fy
            : "Unknown",
          ...(r.release
            ? { "Disclosure release": r.release + " · row " + r.sourceRow }
            : {}),
          "Planned start": date(r.start),
          Occupation: titleCase(r.occupation),
        }}
      />
      {r.reviewUnit && (
        <p>
          The reported pay exceeds $2 million when annualized, so we exclude
          this filing from salary estimates and salary filters.
        </p>
      )}
      {r.flags?.includes("position-mismatch") && (
        <p>The filing purpose counts differ from the total positions.</p>
      )}
      {r.flags?.includes("review-city") && (
        <p>The reported city is under review.</p>
      )}
      {!r.reviewUnit && r.unit === "Hour" && r.fullTime === false && (
        <p>We show hourly pay for part-time roles.</p>
      )}
      {!r.reviewUnit && r.unit === "Hour" && r.fullTime !== false && (
        <p>Annual pay assumes 2,080 hours per year.</p>
      )}
    </>
  );
}
function About({ quarters, lastSeededAt }: Coverage) {
  const label = coverageLabel(quarters);
  return (
    <>
      <h2 id="title">Source and coverage</h2>
      <p>
        H-1B1 Singapore labor condition applications from the U.S. Department of
        Labor quarterly disclosures.
      </p>
      <Fields
        values={{
          Coverage: label || "Unavailable",
          "Quarters imported": num(quarters.length),
          "Last imported": lastSeededAt ? date(lastSeededAt) : "Unavailable",
        }}
      />
    </>
  );
}
export default function Drawer({
  panel,
  paths,
  open,
  employers,
  years,
  coverage,
  viewAll,
}: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    const keyboard = document.activeElement?.matches("a:focus-visible, button:focus-visible");
    dialog.toggleAttribute("autofocus", !keyboard);
    dialog.showModal();
    return () => dialog.close();
  }, []);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.scrollTop = 0;
    if (dialog.hasAttribute("autofocus")) dialog.focus({ preventScroll: true });
    else dialog.querySelector("button")?.focus({ preventScroll: true });
  }, [panel]);
  return (
    <dialog
      ref={ref}
      id="drawer"
      className={panel === "about" ? "about" : ""}
      aria-labelledby="title"
      onCancel={() => open(null)}
      onClick={(e) => {
        if (e.target !== e.currentTarget) return;
        const b = e.currentTarget.getBoundingClientRect();
        if (
          e.clientX < b.left ||
          e.clientX > b.right ||
          e.clientY < b.top ||
          e.clientY > b.bottom
        )
          open(null);
      }}
    >
      <button
        className="icon close"
        aria-label="Close"
        onClick={() => open(null)}
      >
        <X size={22} />
      </button>
      {panel === "about" ? (
        <About {...coverage} />
      ) : "items" in panel ? (
        <Profile
          profilePath={paths.get(panel.name)}
          company={panel}
          years={years}
          open={open}
          viewAll={viewAll}
        />
      ) : (
        <Detail
          row={panel}
          company={employers.find((c) => c.name === panel.name)}
          open={open}
        />
      )}
    </dialog>
  );
}
