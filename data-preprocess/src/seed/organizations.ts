import type { Prisma } from '../../../graphql-server/node_modules/@prisma/client';
import organizations from './organizations.json';
import { textMatchingKey } from '../field-normalize';

export async function linkOrganizations(tx: Prisma.TransactionClient) {
  const aliases = new Map<string, string>();
  for (const { aliases: names, ...org } of organizations) {
    if (org.careersUrl && new URL(org.careersUrl).protocol !== 'https:')
      throw Error('Unsafe careers link');
    for (const name of names) {
      const key = textMatchingKey(name);
      if (aliases.has(key)) throw Error('Duplicate organization alias ' + key);
      aliases.set(key, org.slug);
    }
  }
  // Seed missing rows only. A later replay must preserve manual edits and revoked links.
  await tx.organization.createMany({
    data: organizations.map(({ aliases, ...fields }) => fields),
    skipDuplicates: true,
  });
  const ids = new Map(
    (await tx.organization.findMany()).map((o) => [o.slug, o.id]),
  );
  const unlinked = await tx.employer.findMany({
    where: {
      organizations: { none: {} },
      lcaDisclosures: { some: { visaClass: 'H_1B1_Singapore' } },
    },
    select: { uuid: true, name: true },
  });
  const data = unlinked.flatMap((e) => {
    const slug = aliases.get(textMatchingKey(e.name));
    return slug
      ? [
          {
            employerUuid: e.uuid,
            organizationId: ids.get(slug)!,
            evidence: 'Reviewed legal name: ' + e.name,
          },
        ]
      : [];
  });
  return (
    await tx.employerOrganization.createMany({ data, skipDuplicates: true })
  ).count;
}
