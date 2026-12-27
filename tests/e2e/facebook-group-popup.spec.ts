import type { Page } from '@playwright/test'
import { expect, nativeKeys, protect, test } from './browser'
import { sourcePlayer } from './facebook-player'
import { enable, rule, save, site, status } from './insights-support'
import { expectLocked } from './facebook'

const openPopup = (tab: Page) => tab.evaluate(() => chrome.action.openPopup())
const closePopup = (tab: Page) => tab.evaluate(() => chrome.extension.getViews({ type: 'popup' })[0].close())

function toolbar(tab: Page) {
  return tab.evaluate(() => {
    const popup = chrome.extension.getViews({ type: 'popup' })[0]?.document
    const root = popup?.querySelector('.quick-rule[aria-busy="false"]')
    if (!root) return
    return {
      title: root.querySelector('.source-title')?.textContent,
      category: root.querySelector('.source-category, .group-category [aria-pressed=true]')?.textContent,
      choices: Array.from(root.querySelectorAll('.group-category button'), (b) => [
        b.textContent,
        b.getAttribute('aria-pressed'),
      ]),
      focus: popup?.activeElement?.getAttribute('data-category'),
      retry: !!root.querySelector('.source-pending button:enabled'),
      edit: !!root.querySelector('[aria-label="Edit rule"]:enabled'),
      undo: !!root.querySelector('[aria-label="Undo"]:enabled'),
      controls: root.querySelectorAll('[role=switch],fieldset').length,
      warning: root.querySelector('.source-pending')?.textContent,
      alert: root.querySelector('[role=alert]')?.textContent,
      draft: root.querySelector<HTMLSelectElement>('select')?.value,
      text: root.textContent,
    }
  })
}

function click(tab: Page, selector: string) {
  return tab.evaluate((selector) => {
    const root = chrome.extension.getViews({ type: 'popup' })[0].document.querySelector('.quick-rule')!
    root.querySelector<HTMLButtonElement>(selector)!.click()
  }, selector)
}

function choose(tab: Page, value: string) {
  return tab.evaluate((value) => {
    const popup = chrome.extension.getViews({ type: 'popup' })[0]
    const field = popup.document.querySelector<HTMLSelectElement>('.quick-rule select')!
    field.value = value
    field.dispatchEvent(new Event('change', { bubbles: true }))
  }, value)
}

test('a saved category is editable without proof and never unlocks a conflicting group', async ({ app }) => {
  const { tab, open, context } = app
  await protect(app)
  const { settings } = await enable(tab)
  await sourcePlayer(context)
  const page = await open(site + '/groups/Team?ref=private')
  await page.evaluate(() => {
    document.querySelector('main a')!.setAttribute('href', '/groups/other/')
    document.querySelector('h1')!.textContent = 'Wrong group'
  })
  await expectLocked(page)
  await openPopup(tab)
  await expect
    .poll(() => toolbar(tab))
    .toMatchObject({
      title: '/groups/team',
      category: 'Valuable',
      controls: 0,
      edit: true,
      warning: expect.stringContaining('Wasted'),
    })
  expect((await toolbar(tab))?.text).not.toMatch(/Wrong group|private/)
  await click(tab, '[aria-label="Edit rule"]')
  await expect.poll(() => toolbar(tab)).toMatchObject({ draft: 'valuable', controls: 0 })
  await choose(tab, 'neutral')
  await click(tab, '[type=submit]')
  await expect.poll(() => toolbar(tab)).toMatchObject({ category: 'Neutral', undo: true, controls: 0 })
  expect((await status(tab)).settings.rules).toEqual([
    ...settings.rules.slice(0, -1),
    { ...rule, category: 'neutral' },
  ])
  await click(tab, '[aria-label="Undo"]')
  await expect.poll(() => toolbar(tab)).toMatchObject({ category: 'Valuable', undo: false })
  expect((await status(tab)).settings.rules).toEqual(settings.rules)
  await expectLocked(page)
  await closePopup(tab)
  await page.bringToFront()
  await page.evaluate(() => history.pushState({}, '', '/groups/team/user/8'))
  await openPopup(tab)
  await expect.poll(() => toolbar(tab)).toMatchObject({ edit: false, controls: 0 })
  expect((await toolbar(tab))?.text).not.toContain('Valuable')
})

test('the popup rechecks a loading group and switches its category in one click both ways', async ({
  app,
}) => {
  const { tab, open, context } = app
  await protect(app)
  await enable(tab)
  await sourcePlayer(context)
  const page = await open(site + '/groups/team/')
  await page.evaluate(() => (document.querySelector('h1')!.hidden = true))
  await expectLocked(page)
  await openPopup(tab)
  await expect.poll(() => toolbar(tab)).toMatchObject({ category: 'Valuable', controls: 0 })
  await page.evaluate(() => (document.querySelector('h1')!.hidden = false))
  await expect
    .poll(() => toolbar(tab))
    .toMatchObject({ title: 'Design Lab', category: 'Valuable', controls: 2 })
  await expect(page.locator('attention-video-gate')).toHaveCount(0)
  expect((await toolbar(tab))?.choices).toEqual([
    ['Valuable', 'true'],
    ['Wasted', 'false'],
  ])
  await click(tab, '[data-category=wasted]')
  await expect.poll(() => toolbar(tab)).toMatchObject({ category: 'Wasted', undo: true })
  await expectLocked(page)
  expect((await toolbar(tab))?.choices).toEqual([
    ['Valuable', 'false'],
    ['Wasted', 'true'],
  ])
  await click(tab, '[data-category=valuable]')
  await expect.poll(() => toolbar(tab)).toMatchObject({ category: 'Valuable', undo: true })
  await expect(page.locator('attention-video-gate')).toHaveCount(0)
  expect((await status(tab)).settings.rules.filter((r) => r.kind === 'scope')).toEqual([rule])
})

test('a group draft is rejected when another unverified group replaces its URL', async ({ app }) => {
  const { tab, open, context } = app
  await protect(app)
  const { settings } = await enable(tab)
  await sourcePlayer(context)
  const page = await open(site + '/groups/team')
  await page.evaluate(() => document.querySelector('h1')!.remove())
  await expectLocked(page)
  await openPopup(tab)
  await expect.poll(() => toolbar(tab)).toMatchObject({ edit: true, category: 'Valuable' })
  await click(tab, '[aria-label="Edit rule"]')
  await expect.poll(() => toolbar(tab)).toMatchObject({ draft: 'valuable' })
  await choose(tab, 'wasted')
  await page.evaluate(() => history.pushState({}, '', '/groups/other'))
  await click(tab, '[type=submit]')
  await expect
    .poll(() => toolbar(tab))
    .toMatchObject({ draft: 'wasted', alert: expect.stringMatching(/changed/) })
  expect((await status(tab)).settings.rules).toEqual(settings.rules)
  await click(tab, 'form [type=button]')
  await expect.poll(() => toolbar(tab)).toMatchObject({ title: '/groups/other', edit: true })
  await click(tab, '.rule-actions button')
  await expect.poll(() => toolbar(tab)).toMatchObject({ category: 'Valuable', controls: 0 })
  expect((await status(tab)).settings.rules.map((r) => r.value)).toEqual([
    '',
    '',
    'group:team',
    'group:other',
  ])
  await expectLocked(page)
})

test('a pending exact group override retains its filters when proof returns during editing', async ({
  app,
}) => {
  const { tab, context, open } = app
  await protect(app)
  const { settings } = await enable(tab)
  const exact = {
    ...rule,
    id: 'exact',
    kind: 'page' as const,
    value: '/groups/team',
    category: 'neutral',
    guard: 'on' as const,
    feed: 'off' as const,
  }
  await save(tab, { ...settings, rules: [...settings.rules, exact] })
  await sourcePlayer(context)
  const page = await open(site + '/groups/team')
  await page.evaluate(() => (document.querySelector('h1')!.hidden = true))
  await openPopup(tab)
  await expect.poll(() => toolbar(tab)).toMatchObject({ edit: true, category: 'Neutral', controls: 0 })
  await click(tab, '[aria-label="Edit rule"]')
  await expect.poll(() => toolbar(tab)).toMatchObject({ draft: 'neutral', controls: 0 })
  await choose(tab, 'valuable')
  await page.evaluate(() => (document.querySelector('h1')!.hidden = false))
  await click(tab, '[type=submit]')
  await expect
    .poll(() => toolbar(tab))
    .toMatchObject({ title: 'Design Lab', category: 'Valuable', controls: 2, undo: true })
  expect((await status(tab)).settings.rules).toEqual([...settings.rules, { ...exact, category: 'valuable' }])
  await expectLocked(page)
})

test('a direct group still offers its saved category before a page observer connects', async ({ app }) => {
  const { tab, context, open } = app
  await enable(tab)
  await sourcePlayer(context)
  const page = await open(site + '/groups/team')
  await expect(page.locator('h1')).toHaveText('Design Lab')
  // A tab left open while the extension reloads can lose its page listener.
  await tab.evaluate(async () => {
    const [group] = await chrome.tabs.query({ active: true, lastFocusedWindow: true })
    await chrome.tabs.sendMessage(group.id!, { kind: 'insights-detach' }).catch(() => {})
  })
  await openPopup(tab)
  await expect
    .poll(() => toolbar(tab))
    .toMatchObject({
      title: '/groups/team',
      category: 'Valuable',
      edit: true,
      controls: 0,
      warning: expect.stringMatching(/Reload/),
    })
  await click(tab, '[data-category=wasted]')
  await expect.poll(() => toolbar(tab)).toMatchObject({ category: 'Wasted', undo: true })
  expect((await status(tab)).settings.rules.at(-1)).toEqual({ ...rule, category: 'wasted' })
  await closePopup(tab)
  await page.bringToFront()
  await page.reload()
  await openPopup(tab)
  await expect.poll(() => toolbar(tab)).toMatchObject({ title: 'Design Lab', category: 'Wasted' })
})

test('a slow group can be rechecked, relabeled and undone from the keyboard', async ({ app }) => {
  const { tab, context, open } = app
  await protect(app)
  const { settings } = await enable(tab)
  await sourcePlayer(context)
  const page = await open(site + '/groups/team')
  await page.evaluate(() => {
    const dialog = document.createElement('div')
    dialog.setAttribute('role', 'dialog')
    dialog.innerHTML = '<h1>Shared photo</h1>'
    document.body.append(dialog)
  })
  await expectLocked(page)
  await openPopup(tab)
  await expect.poll(() => toolbar(tab)).toMatchObject({ category: 'Valuable', controls: 0, retry: true })
  await page.evaluate(() => document.querySelector('[role=dialog]')!.remove())
  await click(tab, '[aria-label="Check again"]')
  await expect.poll(() => toolbar(tab)).toMatchObject({ title: 'Design Lab', controls: 2, retry: false })
  await tab.evaluate(() => {
    const doc = chrome.extension.getViews({ type: 'popup' })[0].document
    doc.querySelector<HTMLButtonElement>('[data-category=valuable]')!.focus()
  })
  nativeKeys('Tab')
  await expect.poll(() => toolbar(tab)).toMatchObject({ focus: 'wasted', category: 'Valuable' })
  nativeKeys('space')
  await expect.poll(() => toolbar(tab)).toMatchObject({ focus: 'wasted', category: 'Wasted', undo: true })
  await expectLocked(page)
  nativeKeys('Tab', 'Tab', 'Return')
  await expect.poll(() => toolbar(tab)).toMatchObject({ category: 'Valuable', undo: false })
  expect((await status(tab)).settings.rules).toEqual(settings.rules)
  await expect(page.locator('attention-video-gate')).toHaveCount(0)
})

test('a competing settings save cannot overwrite a group click or let an old Undo clobber a newer rule', async ({
  app,
}) => {
  const { tab, open, context } = app
  await protect(app)
  const { settings } = await enable(tab)
  await sourcePlayer(context)
  const page = await open(site + '/groups/team')
  await openPopup(tab)
  await expect.poll(() => toolbar(tab)).toMatchObject({ category: 'Valuable', controls: 2 })
  const concurrent = await tab.evaluate(
    async (settings) => {
      const root = chrome.extension.getViews({ type: 'popup' })[0].document
      root.querySelector<HTMLButtonElement>('[data-category=wasted]')!.click()
      return chrome.runtime.sendMessage({ kind: 'insights', body: { op: 'save', change: { settings } } })
    },
    { ...settings, rules: settings.rules.map((r) => (r.id === rule.id ? { ...r, category: 'neutral' } : r)) },
  )
  const final = concurrent.ok ? 'neutral' : 'wasted'
  if (!concurrent.ok) expect(concurrent.error).toBe('Conflict')
  await expect
    .poll(async () => (await status(tab)).settings.rules.find((r) => r.id === rule.id)?.category)
    .toBe(final)
  await expect
    .poll(() => toolbar(tab))
    .toMatchObject({ category: concurrent.ok ? 'Neutral' : 'Wasted', undo: !concurrent.ok })
  const result = (await status(tab)).settings
  expect(result.revision).toBe(settings.revision + 1)
  expect(result.rules.filter((r) => r.kind === 'scope')).toEqual([{ ...rule, category: final }])
  if (concurrent.ok) {
    await click(tab, '[data-category=wasted]')
    await expect.poll(() => toolbar(tab)).toMatchObject({ category: 'Wasted', undo: true })
  }
  const latest = (await status(tab)).settings
  const fresh = { ...rule, category: 'neutral', feed: 'off' as const }
  await save(tab, { ...latest, rules: latest.rules.map((r) => (r.id === rule.id ? fresh : r)) })
  await click(tab, '[aria-label="Undo"]')
  await expect.poll(() => toolbar(tab)).toMatchObject({ category: 'Neutral', undo: false })
  expect((await status(tab)).settings.rules.at(-1)).toEqual(fresh)
  await expectLocked(page)
})
