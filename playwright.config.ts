import { defineConfig } from '@playwright/test';

const PORT = 4179;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: 4,
  timeout: 15_000,
  expect: { timeout: 4_000 },
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 1440, height: 900 },
    // Sistemdəki Google Chrome: ayrıca brauzer endirmək lazım gəlmir.
    channel: 'chrome',
    trace: 'retain-on-failure',
  },
  webServer: {
    // Testlər istifadəçiyə gedən quruluşda işləyir (CSP daxil).
    command: `vite build && vite preview --port ${PORT} --strictPort`,
    port: PORT,
    reuseExistingServer: !process.env.CI,
  },
});
