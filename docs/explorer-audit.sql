-- psql -X -v ON_ERROR_STOP=1 -f docs/explorer-audit.sql
-- Run on a migrated staging copy before and after a replay.
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;

SELECT COUNT(*) AS imported_quarters, MAX("lastSeededAt") AS latest_import,
       array_agg('FY'||"fiscalYear"||' Q'||quarter ORDER BY "fiscalYear",quarter) AS releases
FROM "SeededQuarter" WHERE status = 'INGESTED';

SELECT COUNT(*) AS cases, COUNT(DISTINCT d."caseNumber") AS unique_cases,
       COUNT(DISTINCT d."employerUuid") AS address_ids, COUNT(DISTINCT e.name) AS employer_names,
       COUNT(*) FILTER (WHERE NULLIF(trim(d."worksiteCity"),'') IS NULL) AS missing_city,
       COUNT(*) FILTER (WHERE NULLIF(trim(d."worksiteState"),'') IS NULL) AS missing_state,
       COUNT(*) FILTER (WHERE d."fullTimePosition" IS FALSE) AS part_time,
       COUNT(*) FILTER (WHERE d."wageRateOfPayUnit" = 'Hour') AS hourly,
       COUNT(*) FILTER (WHERE d."wageRateOfPayFrom" IS NULL OR d."wageRateOfPayFrom" <= 0
                           OR d."wageRateOfPayUnit" IS NULL) AS missing_pay,
       COUNT(*) FILTER (WHERE EXTRACT(YEAR FROM d."decisionDate" + INTERVAL '3 months')
                           <> EXTRACT(YEAR FROM d."receivedDate" + INTERVAL '3 months')) AS different_fy
FROM "LCADisclosure" d LEFT JOIN "Employer" e ON e.uuid = d."employerUuid"
WHERE d."visaClass" = 'H-1B1 Singapore';

SELECT EXTRACT(YEAR FROM "decisionDate" + INTERVAL '3 months') AS decision_fy,
       "caseStatus", COUNT(*) AS cases
FROM "LCADisclosure" WHERE "visaClass" = 'H-1B1 Singapore'
GROUP BY 1,2 ORDER BY 1,2;

-- Review repeated unusual locations and extreme hourly offers manually.
-- This list is a review queue. It must never drive automatic deletions.
SELECT "worksiteCity","worksiteState",COUNT(*) AS cases,
       COUNT(*) FILTER (WHERE "caseStatus"='Denied') AS denied,
       MAX("wageRateOfPayFrom") FILTER (WHERE "wageRateOfPayUnit"='Hour') AS max_hourly
FROM "LCADisclosure" WHERE "visaClass" = 'H-1B1 Singapore'
GROUP BY 1,2 HAVING (COUNT(*) >= 3 AND bool_and("caseStatus"='Denied'))
    OR MAX("wageRateOfPayFrom") FILTER (WHERE "wageRateOfPayUnit"='Hour') >= 500
ORDER BY 3 DESC,1,2;
SELECT COUNT(*) AS singapore_cases,
  COUNT(*) FILTER (WHERE "releaseId" IS NULL) AS missing_source,
  COUNT(*) FILTER (WHERE "newEmployment">0) AS new_employment,
  COUNT(*) FILTER (WHERE "changeEmployer">0) AS change_employer,
  COUNT(*) FILTER (WHERE "offeredFrom"<>trunc("offeredFrom")) AS fractional_offers,
  COUNT(*) FILTER (WHERE "fullTimePosition" IS NULL) AS unknown_schedule
FROM "LCADisclosure" WHERE "visaClass"='H-1B1 Singapore';

SELECT flag, count(*) FROM "LCADisclosure", unnest("qualityFlags") flag
WHERE "visaClass"='H-1B1 Singapore' GROUP BY flag ORDER BY flag;
SELECT outcome, count(*) FROM "CaseObservation" GROUP BY outcome;
SELECT "caseNumber", "releaseId", "sourceRow" FROM "CaseObservation" WHERE outcome='review';
SELECT count(*) AS active_links, count(DISTINCT "organizationId") AS linked_organizations
FROM "EmployerOrganization" WHERE "validTo" IS NULL;
ROLLBACK;
