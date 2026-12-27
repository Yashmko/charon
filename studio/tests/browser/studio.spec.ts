import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const fixturePath = resolve('src/samples/local-fixture.json');
const fixtureText = await readFile(fixturePath, 'utf8');
const pageNames = ['Overview', 'Findings', 'Policies', 'Ownership', 'Compare', 'Reports'] as const;

async function openSample(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Explore sample report' }).click();
  await expect(page.getByRole('heading', { name: 'SAMPLE · Local synthetic fixture' })).toBeVisible();
}
async function nav(page: Page, name: string): Promise<void> {
  if (name === 'About') { await page.getByRole('button', { name: 'About', exact: true }).last().click(); return; }
  if ((name === 'Settings' || name === 'Help') && await page.getByRole('button', { name, exact: true }).first().isVisible()) {
    await page.getByRole('button', { name, exact: true }).first().click(); return;
  }
  if (await page.getByRole('navigation', { name: 'Primary' }).isVisible()) {
    await page.getByRole('navigation', { name: 'Primary' }).getByRole('button', { name, exact: true }).click();
  } else {
    await page.getByRole('button', { name: 'Open navigation menu' }).click();
    await page.getByRole('navigation', { name: 'Mobile navigation' }).getByRole('button', { name, exact: true }).click();
  }
}

test('local file import, original JSON export, CSV and removal are functional without opt-in', async ({ page }) => {
  const outside: string[] = [];
  page.on('request', (request) => {
    if (!request.url().startsWith('http://127.0.0.1:4173/')) outside.push(request.url());
  });
  await page.goto('/');
  await page.locator('input[type="file"]').setInputFiles(fixturePath);
  await expect(page.getByRole('heading', { name: 'local-fixture.json' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('charon.studio.reports.v1'))).toBeNull();
  await nav(page, 'Reports');
  const imported = page.getByRole('article').filter({ hasText: 'local-fixture.json' }).first();
  await expect(imported.getByText('Temporary · not saved')).toBeVisible();
  await imported.getByText('Export locally').click();
  const jsonDownload = page.waitForEvent('download');
  await imported.getByRole('button', { name: 'Original JSON' }).click();
  expect(await (await jsonDownload).failure()).toBeNull();
  const downloaded = await readFile(await (await jsonDownload).path(), 'utf8');
  expect(downloaded).toBe(fixtureText);
  const csvDownload = page.waitForEvent('download');
  await imported.getByRole('button', { name: 'Findings CSV' }).click();
  const csvText = await readFile(await (await csvDownload).path(), 'utf8');
  expect(csvText).toContain('"finding_id"');
  expect(csvText).toContain('"observed_facts"');
  for (const [label, header] of [['Policies CSV', '"method","path","policy_path"'], ['Ownership CSV', '"url","owning_account","source_field"']] as const) {
    const download = page.waitForEvent('download');
    await imported.getByRole('button', { name: label }).click();
    expect(await readFile(await (await download).path(), 'utf8')).toContain(header);
  }
  await imported.getByRole('button', { name: /Remove local-fixture.json/ }).click();
  await expect(page.getByRole('dialog', { name: 'Remove this report?' })).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Remove report' }).click();
  await expect(page.getByText('No imported reports')).toBeVisible();
  await nav(page, 'Overview');
  await expect(page.getByRole('heading', { name: 'SAMPLE · Local synthetic fixture' })).toBeVisible();
  expect(outside).toEqual([]);
});

test('file, drop and paste share producer schema validation and size limit', async ({ page }) => {
  await page.goto('/');
  await page.locator('input[type="file"]').setInputFiles({ name: 'oversize.json', mimeType: 'application/json', buffer: Buffer.alloc(5 * 1024 * 1024 + 1, 0x20) });
  await expect(page.getByRole('alert').filter({ hasText: /File exceeds/ })).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Close dialog' }).click();
  await page.evaluate(() => {
    const data = new DataTransfer();
    data.items.add(new File(['{"schema_version":"2"}'], 'dropped.json', { type: 'application/json' }));
    const target = document.querySelector('.ch-enter');
    target?.dispatchEvent(new DragEvent('drop', { dataTransfer: data, bubbles: true, cancelable: true }));
  });
  await expect(page.getByRole('dialog').getByText(/mode|finding_count/).first()).toBeVisible();
  await page.getByRole('textbox', { name: 'Report JSON' }).fill('{"schema_version":"2"}');
  await page.getByRole('button', { name: 'Validate & import pasted JSON' }).click();
  await expect(page.getByRole('alert').filter({ hasText: /Import rejected/ })).toBeVisible();
  await page.getByRole('textbox', { name: 'Report JSON' }).fill(fixtureText);
  await page.getByRole('button', { name: 'Validate & import pasted JSON' }).click();
  await expect(page.getByRole('heading', { name: 'Pasted JSON' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('charon.studio.reports.v1'))).toBeNull();
});

test('UTF-8 BOM is preserved on JSON export and malformed UTF-8 is rejected', async ({ page }) => {
  await page.goto('/');
  const withBom = Buffer.concat([Buffer.from([0xEF, 0xBB, 0xBF]), Buffer.from(fixtureText)]);
  await page.locator('input[type="file"]').setInputFiles({ name: 'with-bom.json', mimeType: 'application/json', buffer: withBom });
  await expect(page.getByRole('heading', { name: 'with-bom.json' })).toBeVisible();
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Original JSON' }).click();
  expect(await readFile(await (await pending).path())).toEqual(withBom);
  await page.locator('input[type="file"]').setInputFiles({ name: 'invalid-utf8.json', mimeType: 'application/json', buffer: Buffer.from([0xff, 0xfe]) });
  await expect(page.getByRole('alert').filter({ hasText: /Could not read the file as UTF-8 JSON/ })).toBeVisible();
});

test('storage opt-in survives reload, opt-out verifies removal; old records are not silently erased', async ({ page }) => {
  await page.goto('/');
  await page.evaluate((raw) => {
    localStorage.setItem('charon_studio_imported_reports_v2', JSON.stringify([{ raw: JSON.parse(raw), sourceLabel: 'old-fixture.json' }, { raw: { bogus: true }, sourceLabel: 'invalid.json' }]));
    localStorage.setItem('charon_studio_prefs_v3', JSON.stringify({ theme: 'dark', persistReports: true }));
  }, fixtureText);
  await page.reload();
  await nav(page, 'Settings');
  const saving = page.getByRole('checkbox', { name: /Save imported reports on this device/ });
  await expect(saving).not.toBeChecked();
  await expect(page.locator('.charon-root')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByText(/Older report data is still in browser storage/)).toBeVisible();
  await saving.check();
  await expect(saving).toBeChecked();
  expect(await page.evaluate(() => localStorage.getItem('charon.studio.reports.v1'))).toContain('old-fixture.json');
  await page.reload();
  await expect(page.getByRole('checkbox', { name: /Save imported reports/ })).toBeChecked();
  await page.getByRole('checkbox', { name: /Save imported reports/ }).uncheck();
  expect(await page.evaluate(() => localStorage.getItem('charon.studio.reports.v1'))).toBeNull();
  expect(await page.evaluate(() => localStorage.getItem('charon_studio_imported_reports_v2'))).toContain('invalid.json');
  await page.getByRole('button', { name: 'Remove legacy stored data' }).click();
  await expect(page.getByRole('dialog', { name: 'Remove older browser data?' })).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Remove legacy data' }).click();
  expect(await page.evaluate(() => localStorage.getItem('charon_studio_imported_reports_v2'))).toBeNull();
});

test('filter, selection, keyboard tabs, dialogs and browser history remain usable', async ({ page }) => {
  await page.goto('/');
  await openSample(page);
  await nav(page, 'Findings');
  const search = page.getByRole('textbox', { name: 'Search findings' });
  await search.fill('no-such-rule');
  await expect(page.getByText('No matches')).toBeVisible();
  await page.getByRole('button', { name: 'Reset filters' }).click();
  const inspector = page.getByRole('article', { name: /Finding inspector/ });
  await inspector.getByRole('tab', { name: 'Evidence' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(inspector.getByRole('tab', { name: 'Differences' })).toHaveAttribute('aria-selected', 'true');
  const firstId = new URL(page.url()).hash;
  await page.getByRole('region', { name: 'Filtered finding list' }).locator('button').nth(2).click();
  expect(new URL(page.url()).hash).not.toBe(firstId);
  await page.goBack();
  await expect(page).toHaveURL(/#\/findings/);
  await page.getByRole('button', { name: 'Import report', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Import a CHARON v2 report' });
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('same-count comparison exposes policy changes and absent is not fixed', async ({ page }) => {
  await page.goto('/');
  await nav(page, 'Compare');
  await expect(page.getByText('Recorded policy content changed')).toBeVisible();
  await expect(page.getByText(/not proof of a fix/i)).toBeVisible();
  await page.getByLabel('Current report').selectOption('sample-local');
  await expect(page.getByText(/origins do not overlap/)).toBeVisible();
});

test('duplicate finding IDs remain individually selectable by local position', async ({ page }) => {
  const data = JSON.parse(fixtureText) as { findings: { finding_id: string; title: string }[] };
  data.findings[1]!.finding_id = data.findings[0]!.finding_id;
  data.findings[1]!.title = 'Second synthetic record with duplicate ID';
  await page.goto('/');
  await page.locator('input[type="file"]').setInputFiles({ name: 'duplicate-id.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
  await nav(page, 'Findings');
  await expect(page.getByText(/Duplicate finding_id values/)).toBeVisible();
  await page.getByRole('region', { name: 'Filtered finding list' }).locator('.ch-sheet-editorial').nth(1).click();
  await expect(page.getByRole('article', { name: /Second synthetic record with duplicate ID/ })).toBeVisible();
  await expect(page).toHaveURL(/i=1/);
  await page.reload();
  await expect(page.getByText(/Report not available/)).toBeVisible(); // temporary imports are intentionally not persisted
});

test('policy and ownership links are conservative and suppressed summaries are not invented', async ({ page }) => {
  await page.goto('/');
  await openSample(page);
  await page.getByLabel('Active report').selectOption('sample-vampi-policy');
  await nav(page, 'Policies');
  await expect(page.getByText('2 declarations')).toBeVisible();
  await expect(page.getByText(/no suppression reason, date, or decision evidence/i)).toBeVisible();
  await nav(page, 'Ownership');
  await expect(page.getByText('5 inferred')).toBeVisible();
  await expect(page.getByText(/No caller identity or mismatch is established/)).toBeVisible();
});

test('blocked browser storage cannot silently turn on report persistence', async ({ page }) => {
  await page.addInitScript(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'charon.studio.reports.v1') throw new DOMException('Quota exceeded', 'QuotaExceededError');
      return original.call(this, key, value);
    };
  });
  await page.goto('/');
  await page.locator('input[type="file"]').setInputFiles(fixturePath);
  await nav(page, 'Settings');
  const saving = page.getByRole('checkbox', { name: /Save imported reports/ });
  await saving.click();
  await expect(saving).not.toBeChecked();
  await expect(page.getByRole('alert').first()).toContainText('Opt-in failed');
  expect(await page.evaluate(() => localStorage.getItem('charon.studio.reports.v1'))).toBeNull();
});

test('keyboard skip link focuses main without replacing the report route hash', async ({ page }) => {
  await page.goto('/#/overview?r=sample-local');
  await expect(page.getByRole('heading', { name: 'SAMPLE · Local synthetic fixture' })).toBeVisible();
  const before = new URL(page.url()).hash;
  await page.keyboard.press('Tab');
  const link = page.getByRole('link', { name: 'Skip to main content' });
  await expect(link).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#main-content')).toBeFocused();
  expect(new URL(page.url()).hash).toBe(before);
});

test('responsive screens at required widths, both themes and main screen axe checks', async ({ page }, testInfo) => {
  test.setTimeout(180_000);
  const widths = [320, 375, 390, 768, 1024, 1280, 1440, 1920];
  const measurements: { width: number; page: string; scroll: number; viewport: number }[] = [];
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    const startDims = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, viewport: document.documentElement.clientWidth }));
    measurements.push({ width, page: 'Start', ...startDims });
    expect(startDims.scroll, `Start overflow at ${width}px`).toBeLessThanOrEqual(startDims.viewport + 1);
    await openSample(page);
    for (const name of pageNames) {
      await nav(page, name);
      const dims = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, viewport: document.documentElement.clientWidth }));
      measurements.push({ width, page: name, ...dims });
      expect(dims.scroll, `${name} overflow at ${width}px`).toBeLessThanOrEqual(dims.viewport + 1);
    }
    for (const name of ['Help', 'Settings', 'About']) {
      await nav(page, name);
      const dims = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, viewport: document.documentElement.clientWidth }));
      measurements.push({ width, page: name, ...dims });
      expect(dims.scroll, `${name} overflow at ${width}px`).toBeLessThanOrEqual(dims.viewport + 1);
    }
    if (width === 390) {
      await page.screenshot({ animations: 'disabled', path: 'artifacts/mobile-390.png', fullPage: true });
      await nav(page, 'Settings');
      await page.getByLabel('Appearance').selectOption('dark');
      await page.screenshot({ animations: 'disabled', path: 'artifacts/dark-mobile-390.png', fullPage: true });
    }
    if (width === 1440) {
      await nav(page, 'Overview');
      await page.screenshot({ animations: 'disabled', path: 'artifacts/overview-desktop-1440.png', fullPage: true });
    }
  }
  await testInfo.attach('responsive-measurements', { body: Buffer.from(JSON.stringify(measurements, null, 2)), contentType: 'application/json' });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');
  await openSample(page);
  for (const name of ['Overview', 'Findings', 'Policies', 'Ownership', 'Compare', 'Reports']) {
    await nav(page, name);
    // Axe samples composited colors. Wait for the page reveal and theme transitions.
    await page.evaluate(async () => {
      await Promise.allSettled(document.getAnimations().map((animation) => animation.finished));
    });
    const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(result.violations, `${name}: ${JSON.stringify(result.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) })))}`).toEqual([]);
  }
});

test('closing paste discards text and unreadable storage can be cleared explicitly', async ({ page }) => {
  await page.goto('/');
  const open = page.getByRole('button', { name: 'Import report', exact: true }).last();
  await open.click();
  const paste = page.getByLabel('Report JSON', { exact: true });
  await paste.fill('sensitive draft');
  await page.keyboard.press('Escape');
  await open.click();
  await expect(paste).toHaveValue('');
  await page.keyboard.press('Escape');
  await page.evaluate(() => localStorage.setItem('charon.studio.reports.v1', 'invalid'));
  await page.reload();
  await nav(page, 'Settings');
  await page.getByRole('button', { name: 'Clear imported reports' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Clear all imports' }).click();
  expect(await page.evaluate(() => localStorage.getItem('charon.studio.reports.v1'))).toBeNull();
});

test('another tab cannot resurrect opted-out reports on subsequent import', async ({ page, context }) => {
  await page.goto('/');
  await page.locator('input[type=file]').setInputFiles(fixturePath);
  await nav(page, 'Settings');
  const saving = page.getByLabel(/Save imported reports/);
  await saving.check();
  const other = await context.newPage();
  await other.goto('/#/settings');
  await expect(other.getByLabel(/Save imported reports/)).toBeChecked();
  await saving.uncheck();
  await expect(other.getByLabel(/Save imported reports/)).not.toBeChecked();
  await other.getByLabel('Appearance').selectOption('dark');
  await other.locator('input[type=file]').setInputFiles(resolve('src/samples/vampi-with-policy.json'));
  await expect(other.getByRole('heading', { name: 'vampi-with-policy.json' })).toBeVisible();
  expect(await other.evaluate(() => localStorage.getItem('charon.studio.reports.v1'))).toBeNull();
  await page.reload();
  await expect(saving).not.toBeChecked();
});

test('empty finding ID selects by position without leaking producer values into history', async ({ page }) => {
  const data = JSON.parse(fixtureText);
  data.findings[1].finding_id = '';
  data.findings[1].title = 'Empty identifier record';
  await page.goto('/');
  await page.locator('input[type=file]').setInputFiles({ name: 'empty.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
  await nav(page, 'Findings');
  await page.getByRole('region', { name: 'Filtered finding list' }).locator('.ch-sheet-editorial').nth(1).click();
  await expect(page.getByRole('article', { name: /Empty identifier record/ })).toBeVisible();
  await page.getByRole('region', { name: 'Filtered finding list' }).locator('.ch-sheet-editorial').nth(2).click();
  expect(page.url()).not.toContain('f=');
  await page.goBack();
  await expect(page.getByRole('article', { name: /Empty identifier record/ })).toBeVisible();
});

test('quick navigation, horizontal keyboard scrolling, filters and comparison drill-down', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await openSample(page);
  await page.keyboard.press('Control+k');
  await page.getByRole('dialog').getByRole('button', { name: 'Ownership' }).click();
  const chart = page.getByRole('region', { name: 'Scrollable ownership diagram' });
  await chart.focus();
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => chart.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'list', exact: true }).click();
  await expect(chart).toBeHidden();
  await page.getByRole('searchbox').fill('nonexistent-account');
  await expect(page.getByText('No matching mappings')).toBeVisible();
  await page.getByLabel('Active report').selectOption('sample-vampi-policy');
  await nav(page, 'Policies');
  await page.getByLabel('Search policies').fill('nonexistent-policy');
  await expect(page.getByText('No matching declarations')).toBeVisible();
  await page.getByLabel('Search policies').clear();
  await page.getByLabel('Filter by method').selectOption('DELETE');
  await expect(page.locator('main article')).toHaveCount(1);
  await nav(page, 'Compare');
  await page.getByLabel('Show status').selectOption('new');
  await page.getByRole('button', { name: 'Inspect current' }).first().click();
  await expect(page.getByRole('dialog', { name: 'Finding evidence' })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Compare reports' })).toBeVisible();
});
