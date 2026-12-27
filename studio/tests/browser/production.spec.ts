import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const production = 'http://127.0.0.1:4174/';
const sampleFile = resolve('src/samples/local-fixture.json');

test('built static app enforces no-eval/no-connect CSP and still imports/exports locally', async ({ page }) => {
  const errors: string[] = [];
  const requests: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', (r) => requests.push(r.url()));
  const response = await page.goto(production);
  expect(response?.ok()).toBe(true);
  const policy = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
  expect(policy).toContain("connect-src 'none'");
  expect(policy).not.toContain('unsafe-eval');
  await expect(page.getByRole('heading', { name: 'Understand who can access what.' })).toBeVisible();
  await page.locator('input[type="file"]').setInputFiles(sampleFile);
  await expect(page.getByRole('heading', { name: 'local-fixture.json' })).toBeVisible();
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Original JSON' }).click();
  const downloaded = await pending;
  expect(await readFile(await downloaded.path(), 'utf8')).toBe(await readFile(sampleFile, 'utf8'));
  expect(await page.evaluate(() => localStorage.getItem('charon.studio.reports.v1'))).toBeNull();
  expect(requests.every((url) => url.startsWith(production))).toBe(true);
  expect(errors).toEqual([]);
});

test('light/dark, start/settings/about and mobile modal pass automated WCAG 2.2 A/AA checks', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(production);
  const check = async (name: string) => {
    // Axe samples composited colors. Wait for the page reveal and theme transitions.
    await page.evaluate(async () => {
      await Promise.allSettled(document.getAnimations().map((animation) => animation.finished));
    });
    const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(result.violations, `${name}: ${JSON.stringify(result.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) })))}`).toEqual([]);
  };
  await check('Start light');
  await page.getByRole('button', { name: 'Import report', exact: true }).last().click();
  await check('Import dialog light');
  const trigger = page.getByRole('button', { name: 'Import report', exact: true }).last();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(trigger).toBeFocused();
  await page.getByRole('button', { name: 'Open navigation menu' }).click();
  await page.getByRole('navigation', { name: 'Mobile navigation' }).getByRole('button', { name: 'Settings' }).click();
  await check('Settings light');
  await page.getByLabel('Appearance').selectOption('dark');
  await check('Settings dark');
  await page.getByRole('button', { name: 'About', exact: true }).last().click();
  await check('About dark');
  await page.getByRole('button', { name: 'Open navigation menu' }).click();
  await page.getByRole('navigation', { name: 'Mobile navigation' }).getByRole('button', { name: 'Help' }).click();
  await check('Help dark');
});
