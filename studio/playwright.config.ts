import { defineConfig } from '@playwright/test';
import packagedChromium from '@sparticuz/chromium';
import { existsSync, mkdirSync, readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { brotliDecompressSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';

// Serverless Chromium comes from npm (no browser CDN). Its bundled NSS libraries
// are needed in minimal sandboxes that do not ship libnss3/libnspr4; CI may already have them.
const libRoot = join(tmpdir(), 'charon-studio-browser-libs');
if (process.platform === 'linux' && !existsSync(join(libRoot, 'lib', 'libnss3.so'))) {
  mkdirSync(libRoot, { recursive: true });
  const packed = resolve('node_modules/@sparticuz/chromium/bin/al2023.tar.br');
  const archive = join(libRoot, 'libs.tar');
  writeFileSync(archive, brotliDecompressSync(readFileSync(packed)));
  execFileSync('tar', ['-xf', archive, '-C', libRoot]);
  unlinkSync(archive);
}
if (process.platform === 'linux') process.env.LD_LIBRARY_PATH = `${join(libRoot, 'lib')}:${process.env.LD_LIBRARY_PATH ?? ''}`;
const executablePath = await packagedChromium.executablePath();

export default defineConfig({
  testDir: './tests/browser',
  timeout: 30_000,
  expect: { timeout: 8_000 },
  retries: 0,
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:4173',
    browserName: 'chromium',
    launchOptions: { executablePath, args: ['--no-sandbox', '--disable-dev-shm-usage'] },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: [
    { command: 'npm run dev -- --port 4173 --strictPort', url: 'http://127.0.0.1:4173', reuseExistingServer: !process.env.CI, timeout: 60_000 },
    { command: 'npm run preview -- --port 4174 --strictPort', url: 'http://127.0.0.1:4174', reuseExistingServer: !process.env.CI, timeout: 60_000 },
  ],
  reporter: [['list']],
});
