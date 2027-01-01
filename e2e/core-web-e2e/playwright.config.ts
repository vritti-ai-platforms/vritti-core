import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './src',
  testMatch: '**/*.browser-spec.ts',
  outputDir: './node_modules/.e2e/results',
  globalSetup: './src/support/start.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // A test that passes only on a second try is a broken test
  retries: 0,
  reporter: [['list'], ['html', { outputFolder: './node_modules/.e2e/report', open: 'never' }]],
  use: {
    ...devices['Desktop Chrome'],
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    launchOptions: { slowMo: Number(process.env.SLOW_MO ?? 0) },
  },
});
