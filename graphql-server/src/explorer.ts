import type { PrismaClient } from '@prisma/client';
import type { RequestHandler } from 'express';
import { gzip } from 'node:zlib';
import { promisify } from 'node:util';

const compress = promisify(gzip);
const maxCases = 25_000;
const iso = (d: Date) => d.toISOString().slice(0, 10);
export async function readExplorer(prisma: PrismaClient) {
  const [cases, quarters] = await prisma.$transaction(
    [
      prisma.lCADisclosure.findMany({
        where: { visaClass: 'H_1B1_Singapore' },
        select: {
          caseNumber: true,
          employer: {
            select: {
              name: true,
              organizations: {
                where: { validTo: null },
                take: 1,
                select: {
                  organization: {
                    select: {
                      id: true,
                      displayName: true,
                      logoKey: true,
                      careersUrl: true,
                    },
                  },
                },
              },
            },
          },
          release: { select: { fiscalYear: true, quarter: true } },
          sourceRow: true,
          fullTimePosition: true,
          originalCertDate: true,
          qualityFlags: true,
          offeredFrom: true,
          offeredTo: true,
          totalPositions: true,
          newEmployment: true,
          changeEmployer: true,
          continuedEmployment: true,
          amendedPetition: true,
          changePreviousEmployment: true,
          newConcurrentEmployment: true,
          jobTitle: true,
          socJob: { select: { title: true } },
          worksiteCity: true,
          worksiteState: true,
          wageRateOfPayFrom: true,
          wageRateOfPayTo: true,
          wageRateOfPayUnit: true,
          receivedDate: true,
          decisionDate: true,
          beginDate: true,
          caseStatus: true,
        },
        orderBy: [{ receivedDate: 'desc' }, { caseNumber: 'desc' }],
        take: maxCases + 1,
      }),
      prisma.seededQuarter.findMany({
        where: { status: 'INGESTED' },
        select: { fiscalYear: true, quarter: true, lastSeededAt: true },
        orderBy: [{ fiscalYear: 'asc' }, { quarter: 'asc' }],
      }),
    ],
    { isolationLevel: 'RepeatableRead' },
  );

  if (cases.length > maxCases)
    throw new Error('Explorer capacity exceeded. Refusing a partial export.');
  const organizations: Record<
    string,
    { displayName: string; logoKey: string | null; careersUrl: string | null }
  > = Object.create(null);
  for (const r of cases) {
    const org = r.employer.organizations?.[0]?.organization;
    if (org)
      organizations[org.id] = {
        displayName: org.displayName,
        logoKey: org.logoKey,
        careersUrl: org.careersUrl,
      };
  }
  const records = cases.map((r) => ({
    id: r.caseNumber,
    name: r.employer.name,
    title: r.jobTitle,
    occupation: r.socJob.title,
    organizationId: r.employer.organizations?.[0]?.organization.id ?? null,
    city: r.worksiteCity,
    state: r.worksiteState,
    release: r.release
      ? 'FY' + r.release.fiscalYear + ' Q' + r.release.quarter
      : null,
    sourceRow: r.sourceRow,
    fullTime: r.release ? r.fullTimePosition : null,
    originalCert: r.originalCertDate ? iso(r.originalCertDate) : null,
    flags: r.qualityFlags,
    totalPositions: r.totalPositions,
    newEmployment: r.newEmployment,
    changeEmployer: r.changeEmployer,
    continuedEmployment: r.continuedEmployment,
    amendedPetition: r.amendedPetition,
    changePreviousEmployment: r.changePreviousEmployment,
    newConcurrentEmployment: r.newConcurrentEmployment,
    from: r.offeredFrom?.toString() ?? r.wageRateOfPayFrom?.toString() ?? null,
    to: r.offeredTo?.toString() ?? r.wageRateOfPayTo?.toString() ?? null,
    unit: r.wageRateOfPayUnit,
    filed: iso(r.receivedDate),
    decision: r.decisionDate ? iso(r.decisionDate) : null,
    start: iso(r.beginDate),
    status: r.caseStatus,
  }));
  const coverage = {
    quarters: quarters.map((q) => 'FY' + q.fiscalYear + ' Q' + q.quarter),
    lastSeededAt: quarters.length
      ? new Date(
          Math.max(...quarters.map((q) => q.lastSeededAt.getTime())),
        ).toISOString()
      : null,
  };
  return { records, coverage, organizations };
}

// One bounded read per process per five minutes. Share in-flight work even
// across clients and encodings, and never cache a failed read as empty data.
export function explorerHandler(
  load: () => Promise<unknown>,
  now = Date.now,
): RequestHandler {
  async function encode() {
    const plain = Buffer.from(JSON.stringify(await load()));
    return { plain, compressed: await compress(plain) };
  }
  let pending: ReturnType<typeof encode> | undefined;
  let expires = 0;
  let retryAfter = 0;
  return async (req, res) => {
    try {
      if (now() < retryAfter) throw new Error('Retry pending');
      if (!pending || now() >= expires) {
        expires = Infinity;
        pending = encode()
          .then((data) => {
            expires = now() + 300_000;
            return data;
          })
          .catch((error) => {
            pending = undefined;
            retryAfter = now() + 10_000;
            console.error('Explorer read failed', error);
            throw error;
          });
      }
      const data = await pending;
      const useGzip = req.acceptsEncodings('gzip', 'identity') === 'gzip';
      res
        .type('json')
        .vary('Accept-Encoding')
        .set('Cache-Control', 'public, max-age=60, no-transform');
      if (useGzip) res.set('Content-Encoding', 'gzip');
      res.send(useGzip ? data.compressed : data.plain);
    } catch {
      res
        .status(503)
        .set('Cache-Control', 'no-store')
        .set('Retry-After', '10')
        .json({ error: 'Explorer temporarily unavailable' });
    }
  };
}
