import { expect, test, vi } from 'vitest';
import { rebuildSite } from '../seed/rebuild';

const hook = 'https://example.org/build/private';
test('skip unchanged and unconfigured releases', async () => {
  const request = vi.fn();
  await rebuildSite(false, hook, request);
  await rebuildSite(true, '', request);
  expect(request).not.toHaveBeenCalled();
});
test('rebuild once after cached responses expire', async () => {
  const wait = vi.fn().mockResolvedValue(undefined);
  const request = vi.fn().mockResolvedValue({ ok: true });
  await rebuildSite(true, hook, request, wait);
  expect(wait).toHaveBeenCalledWith(370000);
  expect(request).toHaveBeenCalledTimes(1);
  expect(request).toHaveBeenCalledWith(
    hook,
    expect.objectContaining({ method: 'POST', redirect: 'error' }),
  );
});
test('a failed hook is reported without logging the private URL', async () => {
  const request = vi.fn().mockRejectedValue(new Error(hook));
  await expect(rebuildSite(true, hook, request, vi.fn())).rejects.toThrow(
    /^Site rebuild request failed\. Retry the build separately\.$/,
  );
  await expect(
    rebuildSite(
      true,
      hook,
      vi.fn().mockResolvedValue({ ok: false, status: 503 }),
      vi.fn(),
    ),
  ).rejects.toThrow('HTTP 503');
});
