import assert from 'node:assert/strict';
import { test } from 'node:test';
import { once } from 'node:events';
import type { PrismaClient } from '@prisma/client';
import { createHttpApp } from '../src/http';
import { explorerHandler, readExplorer } from '../src/explorer';

test('read is Singapore only, uses successful imports and refuses truncation', async () => {
  const date = new Date('2025-10-01T00:00:00Z');
  const cases = [
    {
      caseNumber: 'abc',
      employer: {
        name: 'Example',
        organizations: [
          {
            organization: {
              id: 'org',
              displayName: 'Example',
              logoKey: 'example',
              careersUrl: null,
            },
          },
        ],
      },
      offeredFrom: '12.49',
      fullTimePosition: false,
      newEmployment: 1,
      release: { fiscalYear: 2026, quarter: 1 },
      socJob: { title: 'Engineer' },
      receivedDate: date,
      decisionDate: date,
      beginDate: date,
      wageRateOfPayFrom: BigInt(12),
    },
  ];
  const db = {
    $transaction: (data: unknown[]) => Promise.all(data),
    lCADisclosure: {
      findMany: ({ where }: { where: unknown }) => {
        assert.deepEqual(where, { visaClass: 'H_1B1_Singapore' });
        return cases;
      },
    },
    seededQuarter: {
      findMany: ({ where }: { where: unknown }) => {
        assert.deepEqual(where, { status: 'INGESTED' });
        return [{ fiscalYear: 2026, quarter: 1, lastSeededAt: date }];
      },
    },
  } as unknown as PrismaClient;
  const { records, coverage, organizations } = await readExplorer(db);
  assert.equal(records[0].from, '12.49');
  assert.equal(records[0].fullTime, false);
  assert.equal(records[0].newEmployment, 1);
  assert.equal(records[0].release, 'FY2026 Q1');
  assert.equal(organizations[records[0].organizationId!].logoKey, 'example');
  assert.equal(records[0].decision, '2025-10-01');
  assert.deepEqual(coverage, {
    quarters: ['FY2026 Q1'],
    lastSeededAt: date.toISOString(),
  });
  cases.length = 25001;
  await assert.rejects(readExplorer(db), /partial export/);
});

test('cache shares loads across encodings, refreshes, backs off and recovers', async (t) => {
  let now = 1,
    loads = 0;
  const app = createHttpApp();
  app.get(
    '/explorer/v1.json',
    explorerHandler(
      async () => {
        loads++;
        if (loads === 2) throw Error('simulated failure');
        return { loads };
      },
      () => now,
    ),
  );
  const server = app.listen(0, '127.0.0.1');
  t.after(() => {
    server.close();
  });
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const url = 'http://127.0.0.1:' + address.port + '/explorer/v1.json';
  const [plain, zipped] = await Promise.all(
    ['identity', 'gzip'].map((encoding) =>
      fetch(url, { headers: { 'Accept-Encoding': encoding } }),
    ),
  );
  assert.equal(plain.headers.get('content-encoding'), null);
  assert.equal(zipped.headers.get('content-encoding'), 'gzip');
  assert.deepEqual(await plain.json(), await zipped.json());
  assert.equal(loads, 1);
  now += 300001;
  const error = await fetch(url);
  assert.equal(error.status, 503);
  assert.equal(error.headers.get('retry-after'), '10');
  assert.equal((await fetch(url)).status, 503);
  assert.equal(loads, 2);
  now += 10001;
  assert.deepEqual(await (await fetch(url)).json(), { loads: 3 });
});
