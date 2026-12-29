import { renderToStaticMarkup, renderToString } from "react-dom/server";
import App from "./App";
import { render as renderGuide } from "./how-server";
import { Profile } from "./features/explorer/Drawer";
import {
  defaults,
  coverageLabel,
  pageSize,
  prepareSnapshot,
  resultsFor,
  profileLinks,
  date,
  num,
  type Employer,
  type FirstPage,
  type Snapshot,
} from "./features/explorer/model";
import SiteHeader from "./components/SiteHeader";
import { PageFooter } from "./components/layout/page-footer";

export function pages(snapshot: Snapshot) {
  const { records, coverage } = prepareSnapshot(snapshot);
  const employers = resultsFor(records, defaults).results as Employer[];
  const profiles = profileLinks(employers);
  const byName = new Map(employers.map((c) => [c.name, c]));
  const examples = profiles.slice(0, 3).map(({ name, path }) => ({
    name: byName.get(name)?.organization?.displayName || name,
    path,
  }));
  const years = Array.from(new Set(records.map((r) => r.fy))).sort();
  // Include only the first visible rows. All filtering, downloads and drawers
  // use the complete API response after hydration.
  const initial: FirstPage = {
    rows: employers
      .slice(0, pageSize)
      .map((c) => ({ ...c, items: [], roles: c.roles.slice(0, 1) })),
    years,
    profiles,
    total: employers.length,
  };
  return {
    home: { html: renderToString(<App initial={initial} />), initial },
    guide: { html: renderGuide(examples), initial: examples },
    profiles: profiles.map(({ name, path }, index) => {
      const company = byName.get(name)!;
      const others = [
        ...profiles.slice(index + 1),
        ...profiles.slice(0, index),
      ].slice(0, 3);
      const html = renderToStaticMarkup(
        <>
          <SiteHeader />
          <main className="wrap profile">
            <p className="eyebrow">H-1B1 filings for Singaporeans</p>
            <Profile company={company} years={years} />
            <p>
              U.S. Department of Labor · {coverageLabel(coverage.quarters)}
              {coverage.lastSeededAt &&
                " · Updated " + date(coverage.lastSeededAt)}
            </p>
            {others.length > 0 && (
              <section>
                <h2>More H-1B1 employers</h2>
                <div className="related">
                  {others.map((link) => (
                    <a key={link.path} href={link.path}>
                      {link.name}
                    </a>
                  ))}
                </div>
              </section>
            )}
            <a className="link" href="/how">
              H-1B1 visa guide for Singaporeans
            </a>
          </main>
          <PageFooter />
        </>,
      );
      return {
        path,
        name,
        html,
        title: name + " H-1B1 filings for Singaporeans | h1b1.work",
        description:
          "Explore " +
          num(company.count) +
          " H-1B1 filings by " +
          name +
          " for Singaporeans. Compare reported pay, job titles, U.S. worksites and filings by fiscal year.",
      };
    }),
  };
}
