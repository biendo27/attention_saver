import { button, test, expect } from '../e2e/browser'
import { enable, seed, save, today } from '../e2e/insights-support'
import { midnight, minute, shift } from '../../src/insights/dates'
import { identify } from '../../src/insights/context'
import { policy } from '../../src/insights/rules'
import type { Delivery, Segment, Settings } from '../../src/insights/types'

function history(settings: Settings) {
  const classify = policy(settings)
  const rows: Segment[] = []
  const alerts: Delivery[] = []
  const budget = settings.budgets.find((b) => b.kind === 'all')!
  for (let d = 0; d < 90; d++) {
    const day = shift(today, -d)
    const chain = 'chain-' + day
    for (let j = 0; j < 100; j++) {
      const id = crypto.randomUUID()
      const start = midnight(day) + (360 + j) * minute
      const page = identify(new URL('https://www.facebook.com/' + (j % 5 ? 'reel/' + (1000 + j) : '')))
      const { decision } = classify(page)
      rows.push({
        id,
        visit: id,
        chain,
        day,
        start,
        end: start + minute,
        offset: new Date(start).getTimezoneOffset(),
        page,
        decision,
        original: decision,
        media: 'none',
        scopeVersion: settings.scopeVersion,
      })
      if (j !== 23 && j !== 29) continue
      const requested = start + minute
      for (const channel of ['page', 'system'] as const) {
        alerts.push({
          id: crypto.randomUUID(),
          visit: id,
          chain,
          day,
          requested,
          channel,
          ...(channel === 'page' ? { displayed: requested } : { accepted: requested }),
          hits: [{ budget, used: (j + 1) * minute, threshold: j === 23 ? 80 : 100 }],
        })
      }
    }
  }
  return { rows, alerts }
}

// Report samples instead of enforcing machine-specific timing thresholds.
// Use identical browser, hardware and profile settings for before/after runs.
test('90 days of activity with two alerts on each channel per day', async ({ app: { tab } }) => {
  const { settings } = await enable(tab)
  await save(tab, { ...settings, dailyReview: false, weeklyDay: -1 })
  const { rows, alerts } = history(settings)
  await seed(tab, rows, alerts)
  let network = 0
  tab.on('request', (request) => {
    if (/^https?:/.test(request.url())) network++
  })
  const session = await tab.context().newCDPSession(tab)
  const dialog = tab.getByRole('dialog')
  await tab.keyboard.press('i')
  await expect(dialog.locator('.ai-number')).toHaveText('1h 40m')
  await dialog.getByRole('combobox', { name: 'Period', exact: true }).selectOption('custom')
  for (const cpu of [1, 4]) {
    await session.send('Emulation.setCPUThrottlingRate', { rate: cpu })
    const start = performance.now()
    await dialog.getByLabel('From', { exact: true }).fill(shift(today, -89))
    await expect(dialog.locator('.ai-number')).toHaveText('150h', { timeout: 15000 })
    const overview = performance.now()
    await button(dialog, 'Activity').click()
    await expect(dialog.locator('.ai-item')).toHaveCount(20)
    const timeline = performance.now()
    const field = dialog.getByRole('searchbox')
    const samples = await field.evaluate(async (el) => {
      const input = el as HTMLInputElement
      input.focus()
      const values = []
      for (let i = 0; i < 5; i++) {
        input.select()
        for (const key of 'reels') {
          const time = performance.now()
          document.execCommand('insertText', false, key)
          const sync = performance.now() - time
          await new Promise(requestAnimationFrame)
          values.push([sync, performance.now() - time])
        }
      }
      return values
    })
    await expect(field).toHaveValue('reels')
    await expect(dialog.locator('.ai-pages')).toContainText('7200')
    await button(dialog, 'Next page').click()
    await expect(dialog.locator('.ai-pages')).toContainText('21–40')
    const beforeReview = performance.now()
    await button(dialog, 'Review').click()
    const receipts = dialog.locator('details summary').filter({ hasText: '360' })
    await expect(receipts).toBeVisible()
    const review = performance.now()
    const hiddenReceipts = await dialog.locator('.ai-receipt').count()
    await receipts.click()
    await expect(dialog.locator('.ai-receipt').first()).toBeVisible()
    console.log(
      'HISTORY',
      JSON.stringify({
        cpu,
        overview: overview - start,
        timeline: timeline - overview,
        review: review - beforeReview,
        hiddenReceipts,
        visibleReceipts: await dialog.locator('.ai-receipt').count(),
        samples,
        network,
      }),
    )
    await button(dialog, 'Overview').click()
    await dialog.getByLabel('From', { exact: true }).fill(today)
    await expect(dialog.locator('.ai-number')).toHaveText('1h 40m')
  }
  await session.send('Emulation.setCPUThrottlingRate', { rate: 1 })
  expect(network).toBe(0)
})

// Keep machine timing out of correctness assertions. A first view uses a
// fresh report tab in the same offline profile. A repeat uses that tab again.
test('first and repeat review renders on a throttled renderer', async ({ app: { tab, open } }) => {
  const { settings } = await enable(tab)
  await save(tab, { ...settings, dailyReview: false, weeklyDay: -1 })
  const { rows, alerts } = history(settings)
  await seed(tab, rows, alerts)
  for (let round = 0; round < 20; round++) {
    const page = await open('newtab.html#insights')
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('combobox', { name: 'Period', exact: true }).selectOption('custom')
    const from = dialog.getByLabel('From', { exact: true })
    await from.fill(shift(today, -89))
    await expect(dialog.locator('.ai-number')).toHaveText('150h', { timeout: 15000 })
    for (const first of [true, false]) {
      await button(dialog, 'Activity').click()
      await expect(dialog.locator('.ai-item')).toHaveCount(20)
      const sample = await button(dialog, 'Review').evaluate(async (node) => {
        const tasks: number[] = []
        const observe = new PerformanceObserver((list) =>
          tasks.push(...list.getEntries().map((entry) => entry.duration)),
        )
        observe.observe({ entryTypes: ['longtask'] })
        const frame = () => new Promise(requestAnimationFrame)
        await frame()
        const start = performance.now()
        if (!(node instanceof HTMLButtonElement)) throw Error('Review is not a button')
        node.click()
        // The second frame follows a layout in which the receipt summary is visible.
        while (!document.querySelector('.ai details summary')?.getClientRects().length) {
          if (performance.now() - start > 10000) throw Error('Review did not render')
          await frame()
        }
        await frame()
        await frame()
        const elapsed = performance.now() - start
        tasks.push(...observe.takeRecords().map((entry) => entry.duration))
        observe.disconnect()
        return {
          elapsed,
          longest: Math.max(0, ...tasks),
          hidden: document.querySelectorAll('.ai-receipt').length,
        }
      })
      await expect(dialog.locator('details summary').filter({ hasText: '360' })).toBeVisible()
      console.log('REVIEW', JSON.stringify({ round, first, ...sample }))
    }
    // Supersede two history reads. The last request must win even at 4x.
    await from.fill(shift(today, -7))
    await from.fill(shift(today, -44))
    await from.fill(today)
    await expect(dialog.locator('.ai-number')).toHaveText('1h 40m')
    await cdp.detach()
    await page.close()
  }
})
