# Singapore release and backfill runbook

## Local verification

A fresh PostgreSQL 16 import and a replay over a test copy of the previous case extract yielded the same Singapore case fields across all 9,735 case numbers, excluding database-generated organization IDs. The upgrade fixture reconstructed employer and occupation lookup rows, included a Chile case and had a failed quarter. The Chile case stayed unchanged and the failed quarter stayed out of coverage. No production database was used.

| FY2020 Q1 through FY2026 Q4 | Result |
| --- | ---: |
| DOL workbooks / Singapore source rows | 28 / 11,300 |
| Current cases / displayed employer names | 9,735 / 3,028 |
| Status and decision date revisions relative to the old extract | 442 |
| Decisions that moved across a fiscal-year boundary | 363 |
| Restored cities / remaining blanks | 8,578 / 0 |
| Part-time cases / part-time hourly cases | 174 / 166 |
| Lower offers with fractional dollars | 667 |
| Cases with positive new employment / change of employer | 4,441 / 641 |
| Organization records / address-level links / legal names | 30 / 70 / 43 |

FY2026 now contains 891 employer names and 1,608 cases. Certified with a five-filing minimum returns 28 names and 380 cases. Searching for software engineer in Seattle returns 27 names and 191 cases. Purpose counts can overlap. Each filing contributes once to a result. This data describes employer filings, without establishing visa issuance, a hire or an open role.

## Reproduce on a local or staging database

Use Node 20+, Python 3.9+ (standard library only), Docker or PostgreSQL with pg_trgm, and installed dependencies in all three packages. Set DATABASE_URL to the intended database explicitly. Keep the original [DOL disclosure workbooks](https://www.dol.gov/agencies/eta/foreign-labor/performance) together, using their official names such as `LCA_Disclosure_Data_FY2025_Q4.xlsx`. Confirm that the directory contains every intended quarter. Discovery on the current DOL page alone can omit older releases.

```sh
cd graphql-server
npx prisma generate
npx prisma migrate deploy
npm run build
cd ../data-preprocess
npm run build
npm run seed:backfill -- /path/to/workbooks
npm run seed:backfill -- /path/to/workbooks --apply
cd ..
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 -f docs/explorer-audit.sql
```

The default replay rolls back the entire transaction, including run metadata. The apply command commits all supplied releases together. The report counts inserts, updates, older observations, conflicts, skipped releases and new organization links. Counts refer to source rows. On the fresh import 9,735 inserts and 1,565 subsequent updates produced 9,735 current cases. Reapplying the same inputs skipped 28 releases and changed zero cases. Future imports use `npm run seed:run` in data-preprocess. A forced refresh downloads a new copy and compares checksums. Automatic discovery and the historical command use the same promotion logic. The historical command derives the standard DOL URL from the filename. Retain validated workbook copies with their recorded checksums.

## What is stored

- **DisclosureRelease** records the quarter, URL, checksum, parser version, ingestion time and counts by visa class. The reader streams DOL’s first worksheet and keeps only selected Singapore fields. It rejects unsupported layouts, empty Singapore results and duplicate cases within a release. The reader does not retain employer phone or street-address columns.
- **CaseObservation** retains those source values, row number, outcome and before/after case values for applied changes. Replaying an older release cannot reverse a newer decision. Same-date status conflicts go to review. Later releases can correct formatting of occupation codes or ZIPs. A missing city retains the prior worksite pair. An observation from another visa class cannot replace a Singapore case.
- **LCADisclosure** contains the current case, original certification, latest recorded decision, release pointer, decimal pay, independent pay units, nullable schedule and six filing-purpose counts. The explorer uses decimal offers. Rounded BigInt columns remain for existing GraphQL clients. Null decisions remain unknown. Decision FY increments on October 1. Last filed uses receipt date. Release quarter and last import are independent. The coverage dialog uses only successful quarter ledger entries in UTC.
- **Organization** holds display name, domain, logo key, careers URL, source URL and optional verification date. **EmployerOrganization** allows one active association per address record with evidence and validity dates. Initial data comes from 43 curated exact names in `data-preprocess/src/seed/organizations.json`. Logo files live in `react-client/public/brands`. Twelve organizations have direct careers links. Other employers get a careers search. Seeded URLs were transferred from the prior mapping and have no claimed verification date. Before recording a review date, confirm the official destination. Future replays preserve database edits and expired associations. Set validTo to retire an association and create its replacement in the same transaction. Logo metadata never merges legal filing histories.

## Quality checks and rollback

The audit identifies 16 suspect nonannual offers implying over $2 million a year, 8 denied cases with the unusual reported city `lhlkkh` and 55 cases whose purpose counts differ from total positions. Preserve the raw source while reviewing these. Multiple purposes can legitimately overlap. Flagged rates and part-time hourly offers are excluded from annual salary filters and employer medians. Part-time hourly rates remain visible. Other hourly estimates assume 2,080 hours. A populated city is not proof of geographic accuracy.

Before a shared rollout, stop concurrent legacy writers, take a restorable database snapshot and compare the pre/post audit, missing IDs, status transitions and review rows. Apply migration `20261229000000_singapore_releases` and complete the replay before switching API and client together. Restart API processes after promotion or allow five minutes for process caching plus one minute of browser caching. The temporary city supplement has been retired.

A failed transaction rolls back data and successful coverage together. After a committed rollout, restore the pre-promotion snapshot and matching application versions for a complete rollback. Retain the observations and checksum manifest for investigation. Do not rerun an older release as a rollback mechanism. Increment the parser version when replaying the same source files under changed transformation rules.

For regression checks run `npm test` in graphql-server and react-client and `npm run test:run` in data-preprocess. The PostgreSQL integration suites need a disposable TEST_DATABASE_URL with permission to create databases and schemas, plus TEST_POSTGRES_CONTAINER for the GraphQL facet suite. Use the Debian Postgres image for the expected collation.
