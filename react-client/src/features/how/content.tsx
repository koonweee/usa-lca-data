import { Fragment } from "react";
import type { ProfileLink } from "../explorer/model";

export function GuideContent({
  returnUrl,
  examples,
}: {
  returnUrl: string;
  examples: ProfileLink[];
}) {
  return (
    <article className="guideCopy">
      <section id="overview">
        <h2>Who can apply?</h2>
        <p>
          The H-1B1 lets Singaporean citizens work temporarily in the United
          States in a specialty occupation. Start with a written offer from a
          U.S. employer. The role generally needs to require a degree in a
          specific field, and the applicant must show the relevant
          qualifications or their equivalent.
        </p>
        <p>
          The{" "}
          <a
            href="https://fam.state.gov/fam/09FAM/09FAM040210.html"
            target="_blank"
            rel="noopener"
          >
            State Department’s H-1B1 guidance
          </a>{" "}
          sets an annual limit of 5,400 for Singapore.
        </p>
        <h3 id="comparison">H-1B1 vs H-1B</h3>
        <p>
          For{" "}
          <a
            href="https://travel.state.gov/content/travel/en/us-visas/employment/temporary-worker-visas.html"
            target="_blank"
            rel="noopener"
          >
            consular applications
          </a>{" "}
          in specialty occupations, both visas require a certified Labor
          Condition Application (LCA).
        </p>
        <table aria-label="H-1B1 and H-1B visa requirements for specialty occupations">
          <thead>
            <tr>
              <td />
              <th scope="col">H-1B1</th>
              <th scope="col">H-1B</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Citizenship</th>
              <td>Singapore or Chile</td>
              <td>No nationality requirement</td>
            </tr>
            <tr>
              <th scope="row">Employer petition</th>
              <td>Generally not required</td>
              <td>Approval required</td>
            </tr>
          </tbody>
        </table>
      </section>
      <section id="employer">
        <h2>What the employer does</h2>
        <p>
          Before a candidate applies at a U.S. consulate, the employer needs a
          certified LCA covering the role.
        </p>
        <ol>
          <li>
            <strong>Confirm the job and worksite.</strong> Identify the duties,
            location, dates and offered pay. The required wage is generally the
            higher of the prevailing wage for that occupation and area or the
            employer’s actual wage for comparable workers.
          </li>
          <li>
            <strong>Give the required notice.</strong> Follow the{" "}
            <a
              href="https://beta.dol.gov/research-data/fact-sheets/fact-sheet-62m-h1b-notice"
              target="_blank"
              rel="noopener"
            >
              worker notification rules
            </a>{" "}
            on the filing date or within the preceding 30 days. The method
            depends on whether a bargaining representative covers the
            occupation.
          </li>
          <li>
            <strong>File the LCA.</strong> Submit Form ETA-9035/9035E through
            the{" "}
            <a
              href="https://flag.dol.gov/programs/LCA"
              target="_blank"
              rel="noopener"
            >
              Department of Labor’s FLAG system
            </a>
            . Once certified, give the applicant the signed copy marked “H-1B1
            Singapore” and the written offer.
          </li>
        </ol>
      </section>
      <section id="costs">
        <h2>What does it cost?</h2>
        <h3>Applying at a U.S. consulate</h3>
        <p>
          For a direct H-1B1 visa application abroad, the employer generally
          doesn’t need to file a petition with U.S. Citizenship and Immigration
          Services (USCIS) first. The applicant should check the{" "}
          <a
            href="https://travel.state.gov/content/travel/en/us-visas/visa-information-resources/fees/fees-visa-services.html"
            target="_blank"
            rel="noopener"
          >
            visa fee schedule
          </a>{" "}
          and the{" "}
          <a
            href="https://travel.state.gov/content/travel/en/us-visas/Visa-Reciprocity-and-Civil-Documents-by-Country/Singapore.html"
            target="_blank"
            rel="noopener"
          >
            Singapore reciprocity table
          </a>{" "}
          before paying.
        </p>
        <h3>Changing or extending status in the U.S.</h3>
        <p>
          For a Form I-129 petition, check the{" "}
          <a
            href="https://www.uscis.gov/forms/filing-fees/fee-schedule"
            target="_blank"
            rel="noopener"
          >
            USCIS fee schedule
          </a>{" "}
          for the applicable employer category and any additional fees. Budget
          separately for legal support.
        </p>
      </section>
      <section id="timeline">
        <h2>Planning the start date</h2>
        <dl>
          <div>
            <dt>Earliest LCA filing</dt>
            <dd>Six months before the proposed start date</dd>
          </div>
          <div>
            <dt>
              <a
                href="https://flag.dol.gov/programs/LCA"
                target="_blank"
                rel="noopener"
              >
                LCA review
              </a>
            </dt>
            <dd>Within seven working days</dd>
          </div>
          <div>
            <dt>Interview and visa processing</dt>
            <dd>Varies by location and case</dd>
          </div>
        </dl>
        <p>
          Check{" "}
          <a
            href="https://travel.state.gov/content/travel/en/us-visas/visa-information-resources/global-visa-wait-times.html"
            target="_blank"
            rel="noopener"
          >
            appointment estimates
          </a>{" "}
          and allow time for passport return. Confirm the candidate’s work
          authorization and earliest start date.
        </p>
      </section>
      <section id="documentation">
        <h2>Documents to prepare</h2>
        <p>
          For a consular application, compare these items with the latest{" "}
          <a
            href="https://travel.state.gov/content/travel/en/us-visas/employment/temporary-worker-visas.html"
            target="_blank"
            rel="noopener"
          >
            temporary worker visa instructions
          </a>{" "}
          and the appointment confirmation.
        </p>
        <h3>From the employer</h3>
        <ul>
          <li>
            A signed, certified LCA for H-1B1 Singapore covering the position.
          </li>
          <li>
            A written offer or contract describing the role, duties, pay,
            worksite and intended employment period.
          </li>
          <li>Evidence of any applicable employer fee payments.</li>
        </ul>
        <h3>From the applicant</h3>
        <ul>
          <li>
            A valid Singapore passport, DS-160 confirmation page, and photo and
            fee receipt as required by the consulate.
          </li>
          <li>
            Evidence of relevant qualifications, such as a degree, transcripts
            or an evaluation of equivalent credentials.
          </li>
          <li>
            Evidence that the stay is temporary and any additional documents the
            consulate requests.
          </li>
        </ul>
      </section>
      <section id="jobs">
        <h2>For job seekers</h2>
        <p>
          {examples.length > 0 && (
            <>
              {examples.map(({ name, path }, i) => (
                <Fragment key={path}>
                  {i > 0 && (i === examples.length - 1 ? " and " : ", ")}
                  <a href={path}>{name}</a>
                </Fragment>
              ))}{" "}
              {examples.length === 1 ? "has" : "have"} filed for
              Singaporeans.{" "}
            </>
          )}
          <a href="/?intent=newEmployment">Search new employment filings</a> by
          role or city, then check the employer’s careers page for openings.
        </p>
        <blockquote>
          <strong>Talking to a recruiter</strong>
          <p>
            “I’m a Singapore citizen and may qualify for the H-1B1. If I apply
            at a U.S. consulate, would your team be open to filing a Labor
            Condition Application for this role?”
          </p>
        </blockquote>
        <p className="reviewDate">
          Last reviewed <time dateTime="2026-12-29">December 29, 2026</time>
        </p>
        <a className="primary" href={returnUrl}>
          Find H-1B1 employers
        </a>
      </section>
    </article>
  );
}
