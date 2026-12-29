// Run npm run seed:organizations [-- --apply] with DATABASE_URL configured.
// Reuse the ingestion lock and link only reviewed aliases without link history.
import { PrismaClient } from '../../../graphql-server/node_modules/@prisma/client';
import { linkOrganizations } from './organizations';

async function main() {
  const args = process.argv.slice(2);
  const apply = args.length === 1 && args[0] === '--apply';
  if (args.length && !apply) throw Error('Usage: seed:organizations [--apply]');
  const db = new PrismaClient();
  const rollback = Error('Preview');
  let added = 0;
  try {
    await db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(20261229)`;
      added = await linkOrganizations(tx);
      if (!apply) throw rollback;
    }, { timeout: 30000 });
  } catch (error) {
    if (error !== rollback) throw error;
  } finally {
    await db.$disconnect();
  }
  console.log(JSON.stringify({ applied: apply, links: added }));
}
main().catch(() => {
  console.error('Organization linking failed. Inspect database connectivity and reviewed aliases.');
  process.exitCode = 1;
});
