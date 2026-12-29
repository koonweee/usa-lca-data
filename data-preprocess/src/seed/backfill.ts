import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { PrismaClient } from '../../../graphql-server/node_modules/@prisma/client';
import { rebuildSite } from './rebuild';
import { readRelease, publish, type Release } from './release';

export function identify(fileName: string) {
  const m = /^LCA_Disclosure_Data_FY(\d{4})_Q([1-4])\.xlsx$/.exec(fileName);
  if (!m) throw Error('Unexpected filename ' + fileName);
  const fiscalYear = Number(m[1]),
    quarter = Number(m[2]);
  const prefix =
    fiscalYear >= 2026 ? 'media/' : 'sites/dolgov/files/ETA/oflc/pdfs/';
  return {
    fileName,
    fiscalYear,
    quarter,
    sourceUrl: 'https://www.dol.gov/' + prefix + fileName,
  };
}

async function main() {
  const [directory, mode, ...rest] = process.argv.slice(2);
  if (!directory || rest.length || (mode && mode !== '--apply'))
    throw Error('Usage: npm run seed:backfill -- DIRECTORY [--apply]');
  if (!process.env.DATABASE_URL) throw Error('DATABASE_URL is required');
  const files = (await readdir(directory))
    .filter((f) => f.endsWith('.xlsx'))
    .sort();
  if (!files.length) throw Error('No disclosure workbooks');
  const releases: Release[] = [];
  for (const file of files) {
    console.log('Reading', file);
    releases.push(await readRelease(identify(file), join(directory, file)));
  }
  const db = new PrismaClient();
  let changed = false;
  try {
    const dryRun = mode !== '--apply';
    const stats = await publish(db, null, releases, dryRun);
    changed = !dryRun && (stats.links > 0 || stats.report.some(row => !row.skipped));
    console.log(JSON.stringify({ dryRun, ...stats }));
  } finally {
    await db.$disconnect();
  }
  await rebuildSite(changed);
}
if (require.main === module)
  main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
