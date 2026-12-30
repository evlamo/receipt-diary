import { defineConfig } from '@playwright/test'

/** One worker, so memory use stays small. The page is the built one, served as plain files under /receipts/. */
const url = 'http://localhost:4395/receipts/'
const phone = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }
export default defineConfig({
  testDir: 'tests/e2e',
  workers: 1,
  timeout: 60_000,
  forbidOnly: true,
  reporter: [['list']],
  use: { baseURL: url, timezoneId: 'America/New_York', locale: 'en-US' },
  projects: [
    { name: 'phone', testIgnore: 'pictures.spec.ts', use: phone },
    { name: 'computer', testIgnore: 'pictures.spec.ts', use: { viewport: { width: 1280, height: 800 } } },
    { name: 'pictures', testMatch: 'pictures.spec.ts', use: phone },
  ],
  webServer: { command: 'node scripts/serve.ts 4395', url, reuseExistingServer: false },
})
