import { PageFooter } from "@/components/layout/page-footer";
import { useEffect, useState } from "react";
import SiteHeader from "@/components/SiteHeader";
import type { ProfileLink } from "../explorer/model";
import { GuideContent } from "./content";

const sections = {
  overview: "Eligibility",
  employer: "Employer steps",
  costs: "Costs",
  timeline: "Timeline",
  documentation: "Documents",
  jobs: "For job seekers",
};

export default function HowPage({
  examples = [],
}: {
  examples?: ProfileLink[];
}) {
  const [returnUrl, setReturnUrl] = useState("/");
  const [current, setCurrent] = useState("overview");
  useEffect(() => {
    setReturnUrl("/" + window.location.search);
    const ids = Object.keys(sections);
    function track() {
      const active = ids.filter(
        (id) =>
          (document.getElementById(id)?.getBoundingClientRect().top ??
            Infinity) <= 90,
      );
      const bottom =
        window.scrollY + window.innerHeight >=
        document.documentElement.scrollHeight - 2;
      setCurrent(bottom ? "jobs" : active[active.length - 1] || "overview");
    }
    track();
    window.addEventListener("scroll", track, { passive: true });
    window.addEventListener("resize", track);
    return () => {
      window.removeEventListener("scroll", track);
      window.removeEventListener("resize", track);
    };
  }, []);
  return (
    <>
      <a className="skip" href="#overview">
        Skip to guide
      </a>
      <SiteHeader returnUrl={returnUrl} />
      <main className="guidePage">
        <section className="hero">
          <div className="wrap">
            <div className="intro">
              <div className="searchHeading">
                <div className="panorama" aria-hidden="true" />
                <h1>
                  How does the <span>H-1B1 visa work?</span>
                </h1>
              </div>
              <p>
                A guide for Singaporeans and the U.S. employers hiring them.
              </p>
            </div>
          </div>
        </section>
        <div className="guideLayout wrap">
          <aside className="contents" aria-label="Guide sections">
            <p>On this page</p>
            {Object.entries(sections).map(([id, text]) => (
              <a
                key={id}
                href={"#" + id}
                aria-current={current === id ? "location" : undefined}
              >
                {text}
              </a>
            ))}
          </aside>
          <GuideContent examples={examples} returnUrl={returnUrl} />
        </div>
      </main>
      <PageFooter />
    </>
  );
}
