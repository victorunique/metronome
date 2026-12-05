import { it, expect, vi } from 'vitest';
import { WakeManager } from '../../src/wake';
it('F14 acquires once, releases on stop and reports system release', async () => {
  const release = vi.fn(async () => {}),
    addEventListener = vi.fn(),
    request = vi.fn(async () => ({ release, addEventListener })),
    report = vi.fn(),
    wake = new WakeManager(request, report);
  await wake.set(true);
  await wake.set(true);
  expect(request).toHaveBeenCalledTimes(1);
  addEventListener.mock.calls[0][1]();
  expect(report).toHaveBeenCalledWith('Screen wake lock ended. Your screen may dim.');
  await wake.set(true);
  await wake.set(false);
  expect(release).toHaveBeenCalled();
});
it('F14 releases a late promise after stop', async () => {
  let resolve!: (s: any) => void;
  const release = vi.fn(async () => {});
  const wake = new WakeManager(
    () =>
      new Promise((r) => {
        resolve = r;
      }),
    vi.fn(),
  );
  const start = wake.set(true);
  await wake.set(false);
  resolve({ release, addEventListener: vi.fn() });
  await start;
  expect(release).toHaveBeenCalled();
});
it('F14 degrades on rejection without breaking audio', async () => {
  const report = vi.fn(),
    wake = new WakeManager(async () => {
      throw Error();
    }, report);
  await wake.set(true);
  expect(report).toHaveBeenCalledWith("This browser couldn't keep the screen awake.");
});

it('coalesces pending requests and releases only the stale lock after a rapid restart', async () => {
  const old = { release: vi.fn(), addEventListener: vi.fn() };
  const current = { release: vi.fn(), addEventListener: vi.fn() };
  let resolve!: (s: typeof old) => void;
  const request = vi
    .fn()
    .mockImplementationOnce(
      () =>
        new Promise((r) => {
          resolve = r;
        }),
    )
    .mockResolvedValue(current);
  const wake = new WakeManager(request, vi.fn());
  const first = wake.set(true);
  await wake.set(true);
  expect(request).toHaveBeenCalledTimes(1);
  await wake.set(false);
  await wake.set(true);
  resolve(old);
  await first;
  expect(old.release).toHaveBeenCalledOnce();
  expect(current.release).not.toHaveBeenCalled();
  await wake.set(false);
  expect(current.release).toHaveBeenCalledOnce();
});
