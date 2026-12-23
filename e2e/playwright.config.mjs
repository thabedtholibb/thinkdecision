import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: [['list']],
  use: {
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    viewport: { width: 1366, height: 860 },
  },
  projects: [
    {
      name: 'web',
      testMatch: /web\.spec\.mjs/,
      use: {
        ...devices['Desktop Chrome'],
        channel: 'msedge',
        baseURL: 'http://127.0.0.1:4174',
      },
    },
    {
      name: 'desktop',
      testMatch: /desktop\.spec\.mjs/,
      use: {
        ...devices['Desktop Chrome'],
        channel: 'msedge',
        baseURL: 'http://127.0.0.1:4173',
      },
    },
  ],
  webServer: [
    {
      command: 'node ./serve-web.mjs',
      url: 'http://127.0.0.1:4174/DecideAI.html',
      reuseExistingServer: !process.env.CI,
      timeout: 30_000,
    },
    {
      command: 'npx vite preview --host 127.0.0.1 --port 4173 --strictPort',
      cwd: '../desktop/ui',
      url: 'http://127.0.0.1:4173',
      reuseExistingServer: !process.env.CI,
      timeout: 30_000,
    },
  ],
});
