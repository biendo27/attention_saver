import type { Page } from '@playwright/test'
import { test, expect, button, capture } from './browser'
import { command, enable, ledger, restart, rule, save, status, today } from './insights-support'
import { dayKey, midnight, minute, shift } from '../../src/insights/dates'
import type { Delivery, History, Segment } from '../../src/insights/types'
import { exportRows, serialize } from '../../src/insights/export'
import { initialSettings, manualDecision, policy } from '../../src/insights/rules'
import { identify } from '../../src/insights/context'

function entry(day: string, id: string, path: string, offset = 0, minutes = 1) {
  const start = midnight(day) + (600 + offset) * minute
  const page = identify(new URL('https://www.facebook.com/' + path), 'group:team')
  const decision = policy(initialSettings)(page).decision
  const row: Segment = {
    id,
    visit: id,
    day,
    offset: new Date(start).getTimezoneOffset(),
    chain: 'chain-' + day,
    start,
    end: start + minutes * minute,
    decision,
    original: decision,
    page,
    media: 'none',
    scopeVersion: 1,
  }
  return row
}
async function seed(tab: Page, rows: Segment[], deliveries: Delivery[] = [], expire = false) {
  // Disposable profile only. Use the same schema and native IDB transactions as the worker.
  await status(tab)
  await tab.evaluate(
    async ({ rows, deliveries, expire }) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const req = indexedDB.open('attention-insights')
        req.onsuccess = () => resolve(req.result)
        req.onerror = () => reject(req.error)
      })
      try {
        await new Promise<void>((resolve, reject) => {
          const tx = db.transaction(['segments', 'deliveries', 'meta'], 'readwrite')
          tx.oncomplete = () => resolve()
          tx.onabort = () => reject(tx.error)
          for (const row of rows) tx.objectStore('segments').put(row)
          for (const entry of deliveries) tx.objectStore('deliveries').put(entry)
          if (expire) {
            const req = tx.objectStore('meta').get('checkpoint')
            req.onsuccess = () =>
              tx.objectStore('meta').put(
                {
                  ...req.result,
                  pruned: '2001-01-01',
                  prompted: 'expired-id',
                  partial: [rows[0].day],
                  gaps: [rows[0].day],
                },
                'checkpoint',
              )
          }
        })
      } finally {
        db.close()
      }
    },
    { rows, deliveries, expire },
  )
}
test('day 91 removes detail, notes, alert evidence and stale checkpoint IDs before export', async ({
  app,
}) => {
  const { tab, url } = app
  const expired = shift(today, -90),
    retained = shift(today, -89)
  const old = entry(expired, 'expired-id', 'groups/team')
  old.reflection = { note: 'remove-this-note', motive: 'break' }
  const receipt: Delivery = {
    id: 'expired-alert',
    day: expired,
    requested: old.end,
    channel: 'page',
    chain: old.chain,
    visit: old.visit,
    hits: [{ budget: initialSettings.budgets[0], used: minute, threshold: 80 }],
  }
  const next = entry(retained, 'retained', 'reel/44')
  const other = { ...entry(today, 'other', ''), page: identify(new URL('https://other.example/files')) }
  await seed(tab, [old, next, other], [receipt], true)
  await restart(tab, url)
  const all = () => command<History>(tab, { op: 'query', range: { from: expired, to: today } })
  const data = await all()
  expect(data.segments.map((s) => s.id)).toEqual(['retained', 'other'])
  expect(data.totals).toEqual([{ day: expired, ms: minute, site: 'facebook.com', group: 'wasted' }])
  expect(data.deliveries).toEqual([])
  expect(await status(tab)).toMatchObject({ gaps: [], partial: [] })
  const dbDump = await tab.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const r = indexedDB.open('attention-insights')
      r.onsuccess = () => resolve(r.result)
    })
    const tx = db.transaction(Array.from(db.objectStoreNames))
    try {
      return JSON.stringify(
        await Promise.all(
          Array.from(
            db.objectStoreNames,
            (name) =>
              new Promise((resolve) => {
                const r = tx.objectStore(name).getAll()
                r.onsuccess = () => resolve(r.result)
              }),
          ),
        ),
      )
    } finally {
      db.close()
    }
  })
  expect(dbDump).not.toMatch(/expired-id|expired-alert|remove-this-note|groups\/team/)
  const revision = (await status(tab)).settings.revision
  await command(tab, {
    op: 'erase',
    site: 'facebook.com',
    expected: revision,
    generation: (await status(tab)).generation,
  })
  await restart(tab, url)
  const remaining = await all()
  expect(remaining.segments.map((s) => s.id)).toEqual(['other'])
  expect(remaining.totals).toEqual([])
  expect(serialize(exportRows(remaining), 'json')).not.toContain('facebook')
  await command(tab, {
    op: 'erase',
    day: today,
    expected: revision,
    generation: (await status(tab)).generation,
  })
  expect((await all()).segments).toEqual([])
})

test('partial dates suppress comparison and projection without a false recording error', async ({ app }) => {
  const { tab, open, url } = app
  const { settings } = await enable(tab)
  expect(await status(tab)).toMatchObject({ partial: [today], gaps: [] })
  const rows: Segment[] = []
  for (let i = -14; i < 0; i++) {
    const day = shift(today, i)
    const other = entry(day, 'other' + i, '', 12, 2)
    other.page = identify(new URL('https://example.org'))
    rows.push(entry(day, 'lost' + i, 'reel/44', 0, i < -7 ? 9 : 5), other)
  }
  await seed(tab, rows)
  const erase = async (filter: { day?: string; site?: string }) => {
    const { generation, settings } = await status(tab)
    await command(tab, { op: 'erase', generation, expected: settings.revision, ...filter })
  }
  const yesterday = shift(today, -1)
  const before = shift(today, -14)
  await erase({ site: 'facebook.com', day: before })
  await restart(tab, url)
  expect(await status(tab)).toMatchObject({ partial: [before, today], gaps: [] })
  const review = async () => {
    const page = await open('newtab.html#insights/review')
    await button(page, 'Last 7 full days').click()
    await expect(page.getByText(/incomplete data/)).toBeVisible()
    await expect(page.getByText(/less wasted/)).toHaveCount(0)
    return page
  }
  const first = await review()
  await expect(first.getByText(/repeated 52 times/)).toBeVisible()
  await first.close()
  await erase({ site: 'facebook.com', day: yesterday })
  const second = await review()
  await expect(second.getByText(/repeated 52 times/)).toHaveCount(0)
  await second.close()
  await erase({ day: before })
  expect((await status(tab)).partial).toEqual([yesterday, today])
  await erase({ site: 'example.org' })
  expect((await status(tab)).partial).not.toContain(yesterday)
  await erase({ day: today })
  expect((await status(tab)).partial).toContain(today)
  await erase({})
  expect(await status(tab)).toMatchObject({ partial: [today], gaps: [] })
  await save(tab, { ...settings, enabled: false })
  await erase({})
  expect(await status(tab)).toMatchObject({ partial: [], gaps: [] })
})

test('previews a history change, keeps manual edits and remaps a deleted category including its rules', async ({
  app,
}) => {
  const { tab, open } = app
  const { settings } = await enable(tab)
  const a = entry(today, 'first', 'groups/team', 0, 10)
  const manual = entry(today, 'manual', 'groups/team', 10)
  manual.decision = manualDecision(settings, 'neutral')
  const b = entry(today, 'next', 'reel/42', 11, 5)
  await seed(tab, [a, manual, b])
  const custom = { name: 'Course group', group: 'valuable' as const, id: 'course' }
  const result = await save(tab, { ...settings, rules: initialSettings.rules, categories: [custom] })
  const page = await open('newtab.html#insights/settings')
  await button(page, 'Rules').click()
  await button(page, 'Add rule').click()
  await page.getByLabel('Domain', { exact: true }).fill('www.Facebook.com')
  await expect(page.getByRole('alert')).toContainText('already covers')
  await page.getByLabel('Match by').selectOption('scope')
  await page.getByLabel('Source key').fill('group:team')
  await page.getByRole('combobox', { name: 'Category', exact: true }).selectOption('course')
  await page.getByText('Also update matching history', { exact: false }).click()
  await button(page, 'Preview changes').click()
  await expect(page.getByText('1 segments will change.')).toBeVisible()
  await button(page, 'Save rule').click()
  await expect
    .poll(async () => (await ledger(tab)).segments.map((s) => s.decision.category))
    .toEqual(['course', 'neutral', 'wasted'])
  await button(page, 'Overview').click()
  await expect(page.locator('.ai-number')).toHaveText('5m')
  await page.locator('.ai-number').click()
  await expect(page.locator('.ai-item')).toHaveCount(1)
  await expect(page.locator('.ai-item')).toContainText('Reels')
  await button(page.getByRole('dialog'), 'Settings').click()
  await button(page, 'Categories').click()
  await button(page, 'Remove').click()
  await page.getByLabel('Move existing visits').selectOption('valuable')
  await button(page, 'Move and delete').click()
  await expect.poll(async () => (await status(tab)).settings.categories).toEqual([])
  const after = await ledger(tab)
  expect(after.segments.map((s) => s.decision.category)).toEqual(['valuable', 'neutral', 'wasted'])
  expect(after.segments[0].original.category).toBe('wasted')
  expect((await status(tab)).settings.rules.find((r) => r.kind === 'scope')?.category).toBe('valuable')
  const stale = await tab.evaluate(
    async (expected) => chrome.runtime.sendMessage({ kind: 'insights', body: { op: 'erase', expected } }),
    result.settings.revision,
  )
  expect(stale).toEqual({ ok: false, error: 'Conflict' })
  expect((await ledger(tab)).segments).toHaveLength(3)
})

test('measured week can be traced from overview, heatmap, patterns and review at narrow widths', async ({
  app,
}) => {
  const { tab, open } = app
  await enable(tab)
  const rows: Segment[] = []
  for (let i = -7; i <= 0; i++) {
    const day = shift(today, i)
    const useful = entry(day, 'group-' + i, 'groups/team', 0, 10)
    useful.decision = policy({ ...initialSettings, rules: [...initialSettings.rules, rule] })(
      useful.page,
    ).decision
    const reel = entry(day, 'reel-' + i, 'reel/42', 10, 5)
    reel.focusId = 'focus-' + i
    reel.reflection = { motive: 'break', unplanned: true }
    const feed = entry(day, 'feed-' + i, '', 15, 3)
    rows.push(useful, reel, feed)
  }
  await seed(tab, rows)
  const page = await open('newtab.html#insights')
  await page.getByRole('combobox', { name: 'Period', exact: true }).selectOption('custom')
  await page.getByLabel('From', { exact: true }).fill(shift(today, -6))
  await expect(page.locator('.ai-number')).toHaveText('56m')
  for (const section of ['Overview', 'Activity', 'Patterns', 'Review', 'Budgets', 'Settings']) {
    await button(page.getByRole('dialog'), section).click()
    if (section === 'Patterns') {
      await expect(page.getByText('7 / 7 · 100%')).toBeVisible()
      await page.getByRole('combobox', { name: 'Hours', exact: true }).selectOption('6')
      await expect(page.locator('.ai-heat button:enabled')).toHaveCount(7)
    }
    if (section === 'Review') {
      await expect(page.getByText(/repeated 52 times/)).toHaveCount(0)
      await button(page, 'Last 7 full days').click()
      await expect(page.getByText(/repeated 52 times/)).toContainText('48h 32m')
    }
    for (const width of [360, 375, 768, 1440]) {
      await page.setViewportSize({ width, height: 890 })
      const overflow = await page.locator('dialog').evaluate((el) => el.scrollWidth - el.clientWidth)
      expect(overflow, section + ' ' + width).toBeLessThanOrEqual(1)
      await capture(page, 'insights-' + section + '-' + width)
      if (section === 'Patterns' && width <= 375) {
        const cells = await page.locator('.ai-heat button').evaluateAll((buttons) =>
          buttons.map((button) => {
            const { width, height } = button.getBoundingClientRect()
            return Math.min(width, height)
          }),
        )
        expect(cells).toHaveLength(42)
        expect(Math.min(...cells)).toBeGreaterThanOrEqual(44)
      }
      if (section === 'Patterns' && width === 375) {
        const cell = page.locator('.ai-heat button:enabled').first()
        await cell.hover()
        await capture(page, 'insights-heat-hover')
        await page.locator('dialog').evaluate((el) => el.scrollTo({ top: 0, behavior: 'instant' }))
      }
    }
  }
})

test('rejects stale notes and erasure in a second dashboard with the same settings revision', async ({
  app,
}) => {
  const { tab, open } = app
  const initial = await status(tab)
  await seed(tab, [entry(today, 'example-visit', 'reel/21')])
  const other = await open('newtab.html#insights/activity')
  const stale = await ledger(other)
  const edit = {
    op: 'visit' as const,
    expected: initial.settings.revision,
    generation: stale.generation,
    visit: 'example-visit',
  }
  await command(tab, { ...edit, reflection: { note: 'First edit' } })
  const change = (body: object) =>
    other.evaluate((body) => chrome.runtime.sendMessage({ kind: 'insights', body }), body)
  expect(await change({ ...edit, reflection: { note: 'Outdated change' } })).toEqual({
    ok: false,
    error: 'Conflict',
  })
  expect(await change({ op: 'erase', expected: edit.expected, generation: edit.generation })).toEqual({
    ok: false,
    error: 'Conflict',
  })
  const current = await ledger(other)
  expect(current.segments[0].reflection).toEqual({ note: 'First edit' })
  expect(current.generation).toBeGreaterThan(stale.generation)
  expect((await status(other)).settings.enabled).toBe(false)
  await command(other, { ...edit, generation: current.generation, reflection: { motive: 'break' } })
  expect((await ledger(tab)).segments[0].reflection).toEqual({ motive: 'break' })
})

test('preserves a note across a live pagination shift and a skipped reason across label changes', async ({
  app,
}) => {
  const { tab, open } = app
  await enable(tab)
  await seed(
    tab,
    Array.from({ length: 20 }, (_, i) => entry(today, 'row-' + i, 'reel/' + (10 + i), i)),
  )
  const page = await open('newtab.html#insights/activity')
  const items = page.locator('.ai-item')
  await expect(items).toHaveCount(20)
  await items.last().locator('button').first().click()
  const note = page.getByLabel('Private note')
  await note.fill('Keep this note')
  await tab.bringToFront()
  await seed(tab, [entry(today, 'new', 'reel/40', 21)])
  await page.bringToFront()
  // Playwright emulates visible documents even in background tabs.
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect(page.locator('.ai-pages')).toContainText('21–21 / 21')
  await expect(note).toHaveValue('Keep this note')
  await page.getByLabel('Label this visit').selectOption('neutral')
  await button(page, 'Skip question').click()
  await expect
    .poll(async () => (await ledger(tab)).segments[0])
    .toMatchObject({
      decision: { category: 'neutral' },
      reflection: { skipped: true, note: 'Keep this note' },
    })
  await button(page, 'Next page').click()
  await items.last().locator('button').first().click()
  await expect(note).toHaveValue('Keep this note')
  await page.getByLabel('Label this visit').selectOption('valuable')
  await button(page, 'Save visit').click()
  await expect
    .poll(async () => (await ledger(tab)).segments[0])
    .toMatchObject({
      decision: { category: 'valuable' },
      reflection: { skipped: true, note: 'Keep this note' },
    })
})

test('an erase in one dashboard clears open evidence and previews in other tabs', async ({ app }) => {
  const { tab, open } = app
  await enable(tab)
  const row = entry(today, 'evidence', 'reel/55')
  row.reflection = { motive: 'break', note: 'Old personal note' }
  await seed(tab, [row])
  const evidence = await open('newtab.html#insights/visit/evidence')
  await expect(evidence.getByLabel('Private note')).toHaveValue('Old personal note')
  const preview = await open('newtab.html#insights/settings')
  await button(preview, 'Export & delete').click()
  await button(preview, 'Preview export').click()
  await expect(preview.locator('.ai pre')).toContainText('facebook.com')
  const settings = await open('newtab.html#insights/settings')
  await button(settings, 'Export & delete').click()
  await settings.getByLabel('Delete by').selectOption('all')
  await button(settings, 'Delete…').click()
  await button(settings, 'Delete permanently').click()
  await expect(preview.locator('.ai pre')).toHaveCount(0)
  await expect(evidence.getByLabel('Private note')).toHaveCount(0)
  await expect(preview.getByText('No rows for this selection.')).toBeVisible()
  await expect(evidence.getByText('No measured time yet')).toBeVisible()
  expect((await ledger(tab)).segments).toHaveLength(0)
})

test('compares the same two weeks in Vietnamese and English with only the wasted evidence', async ({
  app,
}) => {
  const { tab, open } = app
  await enable(tab)
  const rows: Segment[] = []
  for (let i = -14; i < 0; i++) {
    const day = shift(today, i)
    const study = entry(day, 'work' + i, 'groups/team', 0, 10)
    study.decision = manualDecision(initialSettings, 'valuable')
    rows.push(study, entry(day, 'lost' + i, 'reel/44', 10, i < -7 ? 9 : 5))
  }
  await seed(tab, rows)
  for (const language of ['en', 'vi'] as const) {
    const vi = language === 'vi'
    if (vi) {
      const popup = await open('popup.html')
      await popup.getByLabel('Language').selectOption('vi')
      await expect(popup.locator('html')).toHaveAttribute('lang', 'vi')
      await popup.close()
    }
    const page = await open('newtab.html#insights/review')
    await button(page, vi ? '7 ngày trọn vẹn gần nhất' : 'Last 7 full days').click()
    await expect(page.locator('.ai-number')).toHaveText(vi ? '35 phút' : '35m')
    await expect(page.getByText(vi ? /28 phút lãng phí ít hơn/ : /28m less wasted/)).toBeVisible()
    await expect(page.getByText(vi ? /lặp lại 52 lần/ : /repeated 52 times/)).toContainText(
      vi ? '30 giờ 20 phút' : '30h 20m',
    )
    if (vi) {
      for (const width of [375, 768, 1440]) {
        await page.setViewportSize({ width, height: 890 })
        await capture(page, 'insights-vi-review-' + width)
        expect(
          await page.locator('dialog').evaluate((el) => el.scrollWidth - el.clientWidth),
        ).toBeLessThanOrEqual(1)
      }
    }
    await button(page.locator('section.ai-banner'), vi ? 'Xem bằng chứng' : 'View evidence').click()
    await expect(page.locator('.ai-item')).toHaveCount(14)
    await expect(page.locator('.ai-item').filter({ hasText: /Reels/ })).toHaveCount(14)
    await expect(page.getByText(vi ? '1 giờ 38 phút' : '1h 38m', { exact: true })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.close()
  }
})
