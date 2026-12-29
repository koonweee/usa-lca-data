import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { resolve } from 'node:path';
import { z } from 'zod';
import {
  Prisma,
  type PrismaClient,
} from '../../../graphql-server/node_modules/@prisma/client';
import { RawLCADisclosureSchema } from '../types';
import { DataTransformer } from '../transform';
import { prepareCases } from '../load';
import { linkOrganizations } from './organizations';
import type { SeedCandidate } from './discovery';

const parser = 'sg-1';
const workbook = z.object({
  checksum: z.string().regex(/^[a-f0-9]{64}$/),
  counts: z.record(z.string(), z.number().int().nonnegative()),
  records: z
    .array(
      z.object({
        row: z.number().int().min(2),
        values: RawLCADisclosureSchema,
      }),
    )
    .nonempty(),
});
export type Release = SeedCandidate & z.infer<typeof workbook>;

export async function readRelease(
  candidate: SeedCandidate,
  path: string,
): Promise<Release> {
  const script = resolve(__dirname, '../../src/seed/read_disclosure.py');
  const { stdout } = await promisify(execFile)('python3', [script, path], {
    maxBuffer: 64 * 1024 * 1024,
  });
  const data = workbook.parse(JSON.parse(stdout));
  if (
    data.counts['H-1B1 Singapore'] !== data.records.length ||
    data.records.some((r) => r.values.VISA_CLASS !== 'H-1B1 Singapore')
  )
    throw Error('Visa count mismatch');
  return { ...candidate, ...data };
}

type Prior = {
  visaClass: string;
  decisionDate: Date | null;
  caseStatus: string;
  release: { fiscalYear: number; quarter: number } | null;
};
export function disposition(
  prior: Prior | undefined,
  incoming: { decisionDate?: Date | string | null; caseStatus: string },
  release: Pick<Release, 'fiscalYear' | 'quarter'>,
) {
  if (!prior) return 'insert';
  if (prior.visaClass !== 'H_1B1_Singapore')
    throw Error('Case number belongs to a different visa class');
  const oldDate = prior.decisionDate?.getTime() ?? 0;
  const newDate = incoming.decisionDate
    ? new Date(incoming.decisionDate).getTime()
    : 0;
  const older =
    prior.release &&
    prior.release.fiscalYear * 4 + prior.release.quarter >
      release.fiscalYear * 4 + release.quarter;
  if (older || newDate < oldDate) return 'historical';
  if (newDate === oldDate && prior.caseStatus !== incoming.caseStatus)
    return 'review';
  return 'update';
}

const json = (value: unknown): Prisma.InputJsonValue =>
  JSON.parse(
    JSON.stringify(value, (_, v) => (typeof v === 'bigint' ? String(v) : v)),
  );

async function publishOne(
  tx: Prisma.TransactionClient,
  runId: string,
  input: Release,
) {
  const {
    fiscalYear,
    quarter,
    checksum,
    sourceUrl,
    fileName,
    records,
    counts,
  } = input;
  const key = { fiscalYear, quarter, checksum, parser };
  const recordCount = Object.values(counts).reduce((a, b) => a + b, 0);
  const summary = {
    fiscalYear,
    quarter,
    insert: 0,
    update: 0,
    historical: 0,
    review: 0,
    skipped: false,
  };
  const ledger = {
    seedRunId: runId,
    fiscalYear,
    quarter,
    sourceUrl,
    fileName,
    recordCount,
  };
  if (
    await tx.disclosureRelease.findUnique({
      where: { fiscalYear_quarter_checksum_parser: key },
    })
  ) {
    await tx.seedRunQuarter.create({
      data: { ...ledger, status: 'SKIPPED_ALREADY_SEEDED' },
    });
    return { ...summary, skipped: true };
  }
  const ids = records.map((r) => r.values.CASE_NUMBER);
  if (new Set(ids).size !== ids.length)
    throw Error(
      'Multiple rows for one case in ' + fileName + ' require review',
    );
  if (records.some((r) => r.values.VISA_CLASS !== 'H-1B1 Singapore'))
    throw Error('Invalid visa class');
  const transformed = await new DataTransformer().transformData(
    records.map((r) => r.values),
  );
  const release = await tx.disclosureRelease.create({
    data: { ...key, runId, sourceUrl, visaCounts: counts },
  });
  const existing = await tx.lCADisclosure.findMany({
    where: { caseNumber: { in: ids } },
    include: { release: { select: { fiscalYear: true, quarter: true } } },
  });
  const byId = new Map(existing.map((c) => [c.caseNumber, c]));
  const { lcaDisclosuresWithForeignKeys: rows } = await prepareCases(
    tx,
    transformed,
  );
  const observations: Prisma.CaseObservationCreateManyInput[] = [];
  const inserts: Prisma.LCADisclosureCreateManyInput[] = [];
  for (const [i, row] of rows.entries()) {
    const caseNumber = row.caseNumber;
    const old = byId.get(caseNumber);
    const action = disposition(old, row, input);
    const { row: sourceRow, values } = records[i];
    const next = { ...row, releaseId: release.id, sourceRow };
    if (old) {
      // A reissued workbook can omit a previously populated location. Keep the
      // pair together and never use the employer mailing address as a worksite.
      if (!next.worksiteCity && old.worksiteCity) {
        next.worksiteCity = old.worksiteCity;
        next.normalizedWorksiteCity = old.normalizedWorksiteCity;
        next.worksiteState = old.worksiteState;
        next.worksitePostalCode = old.worksitePostalCode;
        next.worksitePostalCodeValid = old.worksitePostalCodeValid;
      }
      if (!next.originalCertDate && old.originalCertDate)
        next.originalCertDate = old.originalCertDate;
    }
    summary[action]++;
    const applied = action === 'insert' || action === 'update';
    const history: Prisma.CaseObservationCreateManyInput = {
      releaseId: release.id,
      sourceRow,
      caseNumber,
      source: json(values),
      outcome: action,
    };
    if (applied) {
      if (old) {
        const { release: _, ...before } = old;
        history.before = json(before);
      }
      history.after = json(next);
      if (action === 'insert') inserts.push(next);
      else
        await tx.lCADisclosure.update({
          where: { caseNumber },
          data: next,
          select: { caseNumber: true },
        });
    }
    observations.push(history);
  }
  if (inserts.length) await tx.lCADisclosure.createMany({ data: inserts });
  await tx.caseObservation.createMany({ data: observations });
  const ingestedCount = summary.insert + summary.update;
  const now = new Date();
  await tx.seedRunQuarter.create({
    data: { ...ledger, status: 'INGESTED', ingestedCount, ingestedAt: now },
  });
  const imported = {
    sourceUrl,
    lastRunId: runId,
    status: 'INGESTED' as const,
    lastSeededAt: now,
    recordCount,
    ingestedCount,
  };
  await tx.seededQuarter.upsert({
    where: { fiscalYear_quarter: { fiscalYear, quarter } },
    update: imported,
    create: { ...imported, fiscalYear, quarter },
  });
  return summary;
}

export async function publish(
  db: PrismaClient,
  runId: string | null,
  releases: Release[],
  dryRun = false,
) {
  const rollback = new Error('Dry run');
  const report: Awaited<ReturnType<typeof publishOne>>[] = [];
  let links = 0;
  try {
    await db.$transaction(
      async (tx) => {
        // Serialize promotions across incremental and historical runs.
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(20261229)`;
        const id =
          runId ??
          (
            await tx.seedRun.create({
              data: {
                mode: 'FORCE',
                status: 'RUNNING',
                fyStart: Math.min(...releases.map((r) => r.fiscalYear)),
                fyEnd: Math.max(...releases.map((r) => r.fiscalYear)),
              },
            })
          ).id;
        for (const input of [...releases].sort(
          (a, b) => a.fiscalYear - b.fiscalYear || a.quarter - b.quarter,
        )) {
          report.push(await publishOne(tx, id, input));
        }
        links = await linkOrganizations(tx);
        if (!runId) {
          const skippedCount = report.filter((r) => r.skipped).length;
          await tx.seedRun.update({
            where: { id },
            data: {
              status: 'SUCCESS',
              finishedAt: new Date(),
              skippedCount,
              ingestedCount: report.length - skippedCount,
              discoveredCount: report.length,
            },
          });
        }
        if (dryRun) throw rollback;
      },
      { timeout: 240000, maxWait: 10000 },
    );
  } catch (error) {
    if (error !== rollback) throw error;
  }
  return { report, links };
}
