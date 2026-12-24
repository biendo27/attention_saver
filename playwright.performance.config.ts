import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'tests/performance',
  workers: 1,
  timeout: 300000,
  reporter: 'list',
  outputDir: 'test-results/performance',
})
