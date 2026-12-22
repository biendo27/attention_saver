import { chromium } from '@playwright/test'
import { access } from 'node:fs/promises'
import { resolve } from 'node:path'
import { button, capture, expect, openSettings, setGoal } from '../tests/e2e/browser.ts'

const extension = resolve(process.env.ATTENTION_BUNDLE ?? 'release/attention')
await access(resolve(extension, 'manifest.json'))
process.env.ATTENTION_SCREENSHOTS = resolve('release/store-assets')

const context = await chromium.launchPersistentContext('', {
  channel: 'chromium',
  executablePath: process.env.CHROMIUM_PATH,
  locale: 'en-US',
  viewport: { width: 1280, height: 800 },
  args: [
    '--disable-extensions-except=' + extension,
    '--load-extension=' + extension,
    '--host-resolver-rules=MAP * ~NOTFOUND',
  ],
})

try {
  if (!context.serviceWorkers().length) await context.waitForEvent('serviceworker', { timeout: 10000 })
  const page = context.pages()[0] ?? (await context.newPage())
  await page.goto('chrome://newtab/')
  await setGoal(page, 'Finish the first draft')
  await page.mouse.click(20, 210)
  await capture(page, '01-new-tab')

  await button(page, 'Start now').click()
  await page.mouse.move(20, 210)
  await expect(page.getByRole('timer')).toHaveText(/^24:5\d$/)
  await capture(page, '02-focus')

  await button(page, 'Back to new tab').click()
  await openSettings(page)
  await button(page, 'Feed filters & quotes').click()
  await button(page, 'YouTube').click()
  await page.mouse.move(20, 210)
  await expect(page.getByRole('group', { name: 'Hide on YouTube' })).toBeVisible()
  await capture(page, '03-filters')
} finally {
  await context.close()
}
