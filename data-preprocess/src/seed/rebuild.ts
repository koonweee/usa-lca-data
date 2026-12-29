import { setTimeout as delay } from 'node:timers/promises';

// Called once after commit, outside the seed transaction and its failure handler.
// Never report a committed release as failed just because the site needs a retry.
export async function rebuildSite(
  changed: boolean,
  endpoint = process.env.SITE_REBUILD_HOOK,
  request = fetch,
  wait = delay,
) {
  if (!changed || !endpoint) return;
  if (!URL.canParse(endpoint) || new URL(endpoint).protocol !== 'https:')
    throw Error('SITE_REBUILD_HOOK requires HTTPS');
  // Explorer responses can live five minutes in-process and 60s downstream.
  // Include a small margin so the build never races the previous snapshot.
  console.log(
    'Waiting for the explorer cache to expire before requesting a site rebuild.',
  );
  await wait(370_000);
  const response = await request(endpoint, {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(20_000),
  }).catch(() => {
    throw Error('Site rebuild request failed. Retry the build separately.');
  });
  if (!response.ok)
    throw Error(
      'Site rebuild returned HTTP ' +
        response.status +
        '. Retry the build separately.',
    );
  console.log('Requested site rebuild.');
}
