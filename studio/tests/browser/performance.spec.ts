import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

/** Measurement, not a security score or a hard performance guarantee across machines. */
test('measures local 4 MB-class import and finding filtering without network processing', async ({ page }, testInfo) => {
  test.setTimeout(90_000);
  const source = JSON.parse(await readFile(resolve('src/samples/local-fixture.json'), 'utf8')) as {
    schema_version: string; mode: string; finding_count: number; findings: Record<string, unknown>[]; ownership: Record<string, unknown>[];
  };
  const record = source.findings[0];
  if (!record) throw new Error('Missing fixture finding');
  const large = { ...source, findings: [] as Record<string, unknown>[], finding_count: 0 };
  const approxRecordBytes = Buffer.byteLength(JSON.stringify(record)) + 60;
  const count = Math.min(3500, Math.floor(4_000_000 / approxRecordBytes));
  for (let i = 0; i < count; i += 1) {
    large.findings.push({ ...record, finding_id: `${String(record.finding_id)}-sample-${i}`, title: `${String(record.title)} [synthetic copy ${i}]` });
  }
  large.finding_count = large.findings.length;
  const text = JSON.stringify(large);
  expect(Buffer.byteLength(text)).toBeLessThanOrEqual(5 * 1024 * 1024);
  await page.goto('http://127.0.0.1:4174/');
  const started = performance.now();
  await page.locator('input[type="file"]').setInputFiles({ name: 'large-synthetic.json', mimeType: 'application/json', buffer: Buffer.from(text) });
  await expect(page.getByRole('heading', { name: 'large-synthetic.json' })).toBeVisible();
  const importMs = Math.round(performance.now() - started);
  await page.getByRole('navigation', { name: 'Primary' }).getByRole('button', { name: 'Findings' }).click();
  const filterStarted = performance.now();
  await page.getByRole('textbox', { name: 'Search findings' }).fill('sample-1000');
  await expect(page.getByText(new RegExp(`1 of ${large.finding_count} findings`))).toBeVisible();
  const filterMs = Math.round(performance.now() - filterStarted);
  const navigation = await page.evaluate(() => {
    const entry = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    return entry ? Math.round(entry.domContentLoadedEventEnd - entry.startTime) : null;
  });
  const metrics = { bytes: Buffer.byteLength(text), findingCount: large.finding_count, importMs, filterMs, domContentLoadedMs: navigation };
  console.log('LOCAL PERFORMANCE MEASUREMENT', JSON.stringify(metrics));
  await testInfo.attach('performance-metrics', { body: Buffer.from(JSON.stringify(metrics, null, 2)), contentType: 'application/json' });
});
