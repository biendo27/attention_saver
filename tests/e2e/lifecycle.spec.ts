import {
  test,
  expect,
  button,
  openSettings,
  state,
  setGoal,
  protect,
  accessible,
  nativeKeys,
} from './browser'
import { facebook, facebookPages, expectLocked } from './facebook'
import type { Page } from '@playwright/test'

async function stopWorker(tab: Page, origin: string) {
  const session = await tab.context().newCDPSession(tab)
  const { targetInfos } = await session.send('Target.getTargets')
  const worker = targetInfos.find((t) => t.type === 'service_worker' && t.url.startsWith(origin))
  expect(worker).toBeDefined()
  await session.send('Target.closeTarget', { targetId: worker!.targetId })
  await session.detach()
}

test('one-minute Pomodoro, background restart, automatic break and a minute on the ledger', async ({
  app,
}) => {
  test.setTimeout(85_000)
  const { tab } = app
  await setGoal(tab, 'Record the passage of a minute')
  await openSettings(tab)
  await tab.getByLabel('Focus (min)').fill('1')
  await tab.getByLabel('Break (min)').fill('1')
  await tab.getByLabel('Break (min)').press('Enter')
  await expect.poll(async () => (await state(tab)).prefs).toMatchObject({ focusMinutes: 1, breakMinutes: 1 })
  await tab.keyboard.press('Escape')
  await button(tab, 'Start now').click()
  await expect(tab.getByRole('timer')).toBeVisible()
  const original = (await state(tab)).timer!
  expect(original.durationMs).toBe(60_000)
  expect(await tab.evaluate(async () => (await chrome.alarms.get('attention'))?.scheduledTime)).toBe(
    original.startedAt! + 60_000,
  )
  await stopWorker(tab, app.url)
  await tab.reload()
  await expect(tab.getByRole('timer')).toBeVisible()
  expect((await state(tab)).timer).toEqual(original)
  await expect(tab.getByText('Take a break', { exact: true })).toBeVisible({ timeout: 70_000 })
  const settled = await state(tab)
  expect(settled.timer?.phase).toBe('break')
  expect(settled.focusMs[settled.day]).toBe(60_000)
  await button(tab, 'Skip break').click()
  await expect(button(tab, 'Start now')).toBeVisible()
  expect((await state(tab)).timer).toBeNull()
  await button(tab, 'Settings').click()
  await button(tab.getByRole('dialog'), 'Focus time').click()
  await expect(tab.getByRole('heading', { name: 'Last 7 days 1 min', exact: true })).toBeVisible()
  const meters = tab.getByRole('meter')
  await expect(meters).toHaveCount(7)
  await expect(meters.first()).toHaveJSProperty('value', 60_000)
  await expect(meters.nth(1)).toHaveJSProperty('value', 0)
})

test('the first read after an overnight shutdown clears only the old goal and preserves personal data', async ({
  app,
}) => {
  const { tab } = app
  await setGoal(tab, 'Yesterday')
  const old = await state(tab)
  const date = new Date(old.day + 'T12:00:00')
  date.setDate(date.getDate() - 1)
  const yesterday = [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
  const task = { id: 'keep', text: 'Vẫn còn', done: false }
  await tab.evaluate(async (data) => chrome.storage.local.set({ attention: data }), {
    ...old,
    day: yesterday,
    notes: 'Keep these notes',
    tasks: [task],
    revision: old.revision + 1,
  })
  await expect(tab.getByRole('textbox', { name: 'What is your main goal for today?' })).toBeVisible()
  const restored = await state(tab)
  expect(restored).toMatchObject({ day: old.day, goal: null, notes: 'Keep these notes', tasks: [task] })
  const when = await tab.evaluate(async () => (await chrome.alarms.get('attention'))!.scheduledTime)
  expect(new Date(when).getHours()).toBe(4)
  expect(new Date(when).getMinutes()).toBe(0)
  const stale = await tab.evaluate(
    async (old) =>
      chrome.runtime.sendMessage({
        kind: 'change',
        action: { type: 'goal', day: old.day, expectedId: old.goal?.id, text: 'Old overwritten', url: '' },
      }),
    { ...old, day: yesterday },
  )
  expect(stale.ok).toBe(false)
  expect((await state(tab)).goal).toBeNull()
})

test('two tabs cannot wait together, losing focus or restarting the worker never unlocks a video', async ({
  app,
}) => {
  await facebookPages(app.context)
  await protect(app)
  const first = await app.open(facebook + '/reel/11')
  const one = await accessible(first)
  await one.session.send('Emulation.setFocusEmulationEnabled', { enabled: false })
  await expectLocked(first)
  await expect.poll(one.seconds).toBeLessThanOrEqual(178)
  const second = await app.open(facebook + '/watch/?v=22')
  const two = await accessible(second)
  await two.session.send('Emulation.setFocusEmulationEnabled', { enabled: false })
  await expectLocked(second)
  await expect.poll(() => first.evaluate(() => document.hasFocus())).toBe(false)
  const earlier = await one.seconds()
  await expect.poll(two.seconds).toBeLessThanOrEqual(178)
  expect(await one.seconds()).toBe(earlier)
  nativeKeys('ctrl+l')
  await expect.poll(() => second.evaluate(() => document.hasFocus())).toBe(false)
  const later = await two.seconds()
  await second.waitForTimeout(1750)
  expect(await two.seconds()).toBe(later)
  expect(await one.seconds()).toBe(earlier)
  nativeKeys('Escape')
  await first.bringToFront()
  // Escape can return focus to the player before Chrome finishes switching.
  await expect.poll(() => second.evaluate(() => document.hasFocus())).toBe(false)
  const afterSwitch = await two.seconds()
  await stopWorker(app.tab, app.url)
  await expect.poll(one.seconds).toBeLessThan(earlier!)
  await first.waitForTimeout(2100)
  expect((await state(app.tab)).sites.facebook.enabled).toBe(true)
  await expectLocked(first)
  await expectLocked(second)
  expect(await two.seconds()).toBe(afterSwitch)
  await first.reload()
  await expectLocked(first)
  await expect.poll(one.seconds).toBeGreaterThanOrEqual(179)
})

test('a visible tab settles an expired timer even when its alarm is missing', async ({ app: { tab } }) => {
  await setGoal(tab, 'Finish on time')
  const initial = await state(tab)
  const end = await tab.evaluate(async (data) => {
    const startedAt = Date.now()
    await chrome.storage.local.set({
      attention: {
        ...data,
        revision: data.revision + 1,
        timer: {
          id: 'short-focus',
          phase: 'focus',
          durationMs: 3000,
          remainingMs: 3000,
          startedAt,
        },
      },
    })
    return startedAt + 3000
  }, initial)
  await expect(tab.getByRole('timer')).toBeVisible()
  await expect
    .poll(() => tab.evaluate(async () => (await chrome.alarms.get('attention'))?.scheduledTime))
    .toBe(end)
  expect(await tab.evaluate(() => chrome.alarms.clear('attention'))).toBe(true)
  // Read only the rendered page until it transitions. A worker read would settle the timer itself.
  const transitioned = await tab.waitForFunction(() =>
    document.querySelector('main .ad-phase')?.textContent === 'Take a break' ? Date.now() : null,
  )
  expect(Number(await transitioned.jsonValue()) - end).toBeLessThan(1000)
  const settled = await state(tab)
  expect(settled.timer?.startedAt).toBe(end)
  expect(settled.focusMs[initial.day]).toBe(3000)
})

test('two visible windows settle the same deadline only once', async ({ app: { tab, context, url } }) => {
  await setGoal(tab, 'Two windows')
  const created = context.waitForEvent('page')
  await tab.evaluate(
    (url) => chrome.windows.create({ url: url + 'newtab.html', width: 700, height: 620 }),
    url,
  )
  const second = await created
  await expect(second.locator('.attention-dashboard')).toBeVisible()
  const original = await state(tab)
  const end = await tab.evaluate(async (attention) => {
    const startedAt = Date.now()
    await chrome.storage.local.set({
      attention: {
        ...attention,
        revision: attention.revision + 1,
        timer: { id: 'shared-focus', phase: 'focus', durationMs: 3500, remainingMs: 3500, startedAt },
      },
    })
    return startedAt + 3500
  }, original)
  for (const page of [tab, second]) {
    expect(await page.evaluate(() => document.hidden)).toBe(false)
    await expect(page.getByRole('timer')).toBeVisible()
  }
  await expect
    .poll(() => tab.evaluate(async () => (await chrome.alarms.get('attention'))?.scheduledTime))
    .toBe(end)
  expect(await tab.evaluate(() => chrome.alarms.clear('attention'))).toBe(true)
  await Promise.all(
    [tab, second].map((page) => expect(page.locator('main .ad-phase')).toHaveText('Take a break')),
  )
  const saved = await state(tab)
  expect(saved.focusMs[original.day]).toBe(3500)
  expect(saved.timer?.startedAt).toBe(end)
  expect(saved.revision).toBe(original.revision + 2)
})
