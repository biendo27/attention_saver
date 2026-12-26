import { test as base, chromium, expect } from '@playwright/test'
import { cpSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { bundle, permission, state } from '../e2e/browser'
import { ledger, status } from '../e2e/insights-support'
import { expectLocked, facebookPages, facebook } from '../e2e/facebook'

const previous = process.env.ATTENTION_PREVIOUS
if (previous)
  base('upgrade a running 1.7.2 profile in place', async () => {
    expect(process.env.ATTENTION_TEST_DISPLAY).toBe('isolated')
    const root = mkdtempSync(join(tmpdir(), 'attention-upgrade-'))
    const path = join(root, 'extension')
    cpSync(previous, path, { recursive: true })
    const launch = () =>
      chromium.launchPersistentContext(join(root, 'profile'), {
        executablePath: process.env.CHROMIUM_PATH,
        locale: 'en-US',
        headless: false,
        args: [
          '--disable-extensions-except=' + path,
          '--load-extension=' + path,
          '--ozone-platform=x11',
          '--no-first-run',
          '--host-resolver-rules=MAP * ~NOTFOUND',
        ],
      })
    let context = await launch()
    try {
      const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'))
      const url = worker.url().replace(/[^/]+$/, '')
      const old = await context.newPage()
      await old.goto(url + 'newtab.html')
      await expect(old.locator('#ad-goal')).toBeVisible()
      const popup = await context.newPage()
      await popup.goto(url + 'popup.html')
      await popup.locator('.summary').click()
      await permission(popup.getByRole('switch', { name: 'Facebook', exact: true }))
      await expect(popup.getByRole('status')).toContainText('Filtering 1 site')
      await popup.close()
      const original = await old.evaluate(async () => {
        const change = (action: unknown) => chrome.runtime.sendMessage({ kind: 'change', action })
        const result = await change({ type: 'notes', text: 'Upgrade example', previous: '' })
        const quote = result.data.displayedQuote.text
        const hidden = await chrome.runtime.sendMessage({
          kind: 'tab-quote',
          command: 'hide',
          expected: quote,
        })
        const goal = await change({
          type: 'goal',
          day: result.data.day,
          expectedId: null,
          text: 'Upgrade sample',
          url: '',
        })
        const start = await change({ type: 'start', goalId: goal.data.goal.id, requestId: 'upgrade-test' })
        return { hidden: hidden.data.hiddenQuotes, timer: start.data.timer }
      })
      expect(original.hidden).toBe(1)
      expect(original.timer.phase).toBe('focus')
      const other = await context.newPage()
      await other.goto(url + 'newtab.html')
      expect((await state(other)).timer).toEqual(original.timer)
      await context.close()
      // The --load-extension test harness reuses a cached worker across
      // restarts. Clear only that cache in this throwaway profile.
      rmSync(join(root, 'profile', 'Default', 'Service Worker'), { recursive: true })
      rmSync(path, { recursive: true })
      cpSync(bundle, path, { recursive: true })

      context = await launch()
      const restarted =
        context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker', { timeout: 10000 }))
      expect(restarted.url()).toBe(worker.url())

      const page = await context.newPage()
      await page.goto(url + 'newtab.html')
      await expect(page.locator('.attention-dashboard')).toBeVisible()
      const check = await context.newPage()
      await check.goto(url + 'popup.html')
      await expect
        .poll(
          () => check.evaluate(async () => (await chrome.runtime.sendMessage({ kind: 'read' })).data.theme),
          { timeout: 10000 },
        )
        .toBe('system')
      expect(await state(page)).toMatchObject({
        notes: 'Upgrade example',
        schemaVersion: 2,
        timer: original.timer,
        hiddenQuotes: 1,
        sites: { facebook: { enabled: true } },
      })
      expect(
        await page.evaluate(() =>
          chrome.runtime.sendMessage({
            kind: 'change',
            action: { type: 'quotes', value: { builtIn: true, lists: [] } },
          }),
        ),
      ).toMatchObject({ ok: false, error: 'Reload Attention to finish updating' })
      expect((await state(page)).notes).toBe('Upgrade example')
      expect((await status(page)).settings.enabled).toBe(false)
      expect(
        await page.evaluate(async () => {
          const access = await chrome.permissions.getAll()
          return {
            permissions: access.permissions?.filter((p) => p === 'idle' || p === 'notifications'),
            registrations: (await chrome.scripting.getRegisteredContentScripts()).map((s) => s.id),
          }
        }),
      ).toEqual({ permissions: [], registrations: ['attention-facebook'] })
      await facebookPages(context)
      const player = await context.newPage()
      await player.goto(facebook + '/reel/77/')
      await expectLocked(player)
      await page.bringToFront()
      expect(await ledger(page)).toMatchObject({ segments: [], totals: [], deliveries: [] })
    } finally {
      await context.close()
      rmSync(root, { recursive: true })
    }
  })
