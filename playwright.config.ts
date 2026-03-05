/**
 * Playwright configuration for RapidTriageME E2E tests
 *
 * Environment variables:
 *   RAPIDTRIAGE_BASE_URL   – target site   (default: https://rapidtriage.me)
 *   RAPIDTRIAGE_TEST_TOKEN – bearer token for API tests
 *   TEST_EMAIL             – login email   (default: demo@example.com)
 *   TEST_PASSWORD          – login password (default: demo1234)
 */

import { defineConfig, devices } from '@playwright/test';

const baseURL = process.env.RAPIDTRIAGE_BASE_URL || 'https://rapidtriage.me';

export default defineConfig({
  testDir: './playwright',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  retries: process.env.CI ? 2 : 0,
  reporter: [['list'], ['html', { outputFolder: 'playwright-report', open: 'never' }]],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'on',
    video: 'retain-on-failure',
  },
  projects: [
    /* ------------------------------------------------------------ */
    /*  Setup: authenticates once and saves storage state            */
    /* ------------------------------------------------------------ */
    {
      name: 'billing-flows',
      testMatch: /flows\/billing\/.*\.spec\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        screenshot: 'on',
      },
    },
    {
      name: 'setup',
      testMatch: /.*auth-setup\.ts/,
    },

    /* ------------------------------------------------------------ */
    /*  Default browser tests (unauthenticated + UI)                */
    /* ------------------------------------------------------------ */
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },

    /* ------------------------------------------------------------ */
    /*  Authenticated browser tests (depend on setup)               */
    /* ------------------------------------------------------------ */
    {
      name: 'authenticated',
      use: {
        ...devices['Desktop Chrome'],
        storageState: 'playwright/.auth/user.json',
      },
      dependencies: ['setup'],
      testMatch: /.*32-session.*\.spec\.ts/,
    },

    /* ------------------------------------------------------------ */
    /*  API-only tests                                               */
    /* ------------------------------------------------------------ */
    {
      name: 'api',
      testMatch: /.*\.api\.spec\.ts/,
      use: {
        browserName: 'chromium',
      },
    },

    /* ------------------------------------------------------------ */
    /*  Flow-based projects                                          */
    /* ------------------------------------------------------------ */
    {
      name: 'auth-flows',
      testMatch: /flows\/auth\/.*\.spec\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        screenshot: 'on',
        video: 'on',
      },
    },
    {
      name: 'api-flows',
      testMatch: /flows\/api\/.*\.spec\.ts/,
    },
    {
      name: 'marketing-flows',
      testMatch: /flows\/marketing\/.*\.spec\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        screenshot: 'on',
      },
    },
    {
      name: 'session-flows',
      testMatch: /flows\/session\/.*\.spec\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        screenshot: 'on',
      },
    },
  ],
});
