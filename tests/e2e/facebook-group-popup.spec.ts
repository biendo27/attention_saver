import type { Page } from '@playwright/test'
import { button, capture, clickToolbar, expect, nativeKeys, protect, test } from './browser'
import { sourcePlayer } from './facebook-player'
import { identify } from '../../src/insights/context'
import { midnight } from '../../src/insights/dates'
import { policy } from '../../src/insights/rules'
import {
  chooseCategory as choose,
  enable,
  ledger,
  restart,
  rule,
  save,
  seed,
  site,
  status,
  today,
} from './insights-support'
import { expectLocked } from './facebook'

const openPopup = (tab: Page) => tab.evaluate(() => chrome.action.openPopup())
const closePopup = (tab: Page) => tab.evaluate(() => chrome.extension.getViews({ type: 'popup' })[0].close())

test('a two-line group and its category picker fit in the real toolbar in both languages', async ({
  app,
}) => {
  const { tab, context, open } = app
  await protect(app)
  const { settings } = await enable(tab)
  const start = midnight(today)
  const feed = identify(new URL(site))
  const decision = policy(settings)(feed).decision
  await seed(tab, [
    {
      id: 'past',
      visit: 'past',
      chain: 'past',
      day: today,
      start,
      end: start + 138000,
      offset: new Date(start).getTimezoneOffset(),
      decision,
      original: decision,
      page: feed,
      media: 'none',
      scopeVersion: 1,
    },
  ])
  await restart(tab, app.url)
  const custom = {
    id: 'study',
    name: 'Khóa học thiết kế giao diện và trải nghiệm số',
    group: 'valuable' as const,
  }
  await save(tab, {
    ...settings,
    categories: [custom],
    onPage: false,
    budgets: [{ ...settings.budgets[0], minutes: 2 }],
    rules: [...settings.rules.slice(0, -1), { ...rule, guard: 'off' }],
  })
  await sourcePlayer(context)
  const page = await open(site + '/groups/team')
  const title = 'Design Studio Premium Lab & Playground'
  await page.evaluate((name) => {
    document.title = name + ' | Facebook'
    document.querySelector('h1')!.textContent = name
    document.querySelector('main a')!.textContent = name
  }, title)
  await openPopup(tab)
  await expect.poll(() => toolbar(tab)).toMatchObject({ title, controls: 2 })
  const layout = () =>
    tab.evaluate(async () => {
      const win = chrome.extension.getViews({ type: 'popup' })[0]
      const doc = win.document
      await doc.fonts.ready
      const picker = doc.querySelector<HTMLSelectElement>('.rule-actions select')
      const box = picker?.getBoundingClientRect()
      const root = doc.documentElement
      return {
        titleLines: Math.round(doc.querySelector('.source-title')!.clientHeight / 21),
        label:
          picker?.querySelector('selectedcontent')?.textContent ?? picker?.selectedOptions[0]?.textContent,
        enabled: !!picker && !picker.disabled,
        over: !!doc.querySelector('.daily-usage progress[data-warning=true]'),
        fits: !!box && box.height >= 44 && box.width >= 210 && box.right <= root.clientWidth,
        oldButtons: doc.querySelectorAll('button[data-category]').length,
        overflow: Math.max(root.scrollWidth - root.clientWidth, root.scrollHeight - root.clientHeight),
        lastVisible:
          doc.querySelector('.destinations button:last-child')!.getBoundingClientRect().bottom <=
          win.innerHeight,
      }
    })
  const expected = {
    over: true,
    titleLines: 2,
    enabled: true,
    fits: true,
    oldButtons: 0,
    overflow: 0,
    lastVisible: true,
  }
  await expect.poll(layout).toEqual({ ...expected, label: 'Valuable' })
  await expect
    .poll(() => toolbar(tab))
    .toMatchObject({ text: expect.stringContaining('Wasted today across all sites') })
  await click(tab, '.language input[value=vi]')
  await expect.poll(layout).toEqual({ ...expected, label: 'Hữu ích' })
  await expect
    .poll(() => toolbar(tab))
    .toMatchObject({ text: expect.stringContaining('2 phút 18 giây / 2 phút') })
  await clickToolbar(tab, '.rule-actions select')
  await clickToolbar(tab, '.rule-actions select:last-child option[value=wasted]')
  await expect.poll(layout).toEqual({ ...expected, label: 'Lãng phí' })
  await click(tab, '[aria-label="Hoàn tác"]')
  await expect.poll(layout).toEqual({ ...expected, label: 'Hữu ích' })
  await choose(tab, 'unclassified')
  await expect.poll(layout).toEqual({ ...expected, label: 'Chưa phân loại' })
  // A flex item can split every letter without overflowing the popup.
  // Inspect the actual text lines at half the normal toolbar width.
  const narrow = await tab.evaluate(async () => {
    const win = chrome.extension.getViews({ type: 'popup' })[0]
    const doc = win.document
    const button = doc.querySelector<HTMLElement>('.undo-rule')!
    const picker = doc.querySelector<HTMLSelectElement>('.rule-actions select')!
    const value = picker.querySelector<HTMLElement>('.ui-selected') ?? picker
    const range = doc.createRange()
    range.selectNodeContents(button.lastChild!)
    doc.body.style.width = '156px'
    doc.documentElement.style.fontSize = '20px'
    try {
      await new Promise((done) => win.requestAnimationFrame(() => win.requestAnimationFrame(done)))
      return {
        undoLines: range.getClientRects().length,
        undoFits: button.scrollWidth <= button.clientWidth && button.clientHeight >= 44,
        categoryFits: value.scrollWidth <= value.clientWidth && value.clientWidth > 0,
      }
    } finally {
      doc.body.style.removeProperty('width')
      doc.documentElement.style.removeProperty('font-size')
    }
  })
  expect(narrow).toEqual({ undoLines: 1, undoFits: true, categoryFits: true })
  await choose(tab, custom.id)
  await expect.poll(layout).toEqual({ ...expected, label: custom.name + ' · Hữu ích' })
  const style = await tab.evaluate(() => {
    const win = chrome.extension.getViews({ type: 'popup' })[0]
    const select = win.document.querySelector<HTMLSelectElement>('.rule-actions select')!
    const trigger = win.getComputedStyle(select)
    const value = select.querySelector<HTMLElement>('.ui-selected')
    const edge = select.getBoundingClientRect().right
    const space = value && edge - value.getBoundingClientRect().right
    return {
      label: select.title,
      overflow: value ? win.getComputedStyle(value).textOverflow : trigger.textOverflow,
      clipped: value ? value.scrollWidth > value.clientWidth : trigger.backgroundImage !== 'none',
      inset: space ?? parseFloat(trigger.paddingRight),
    }
  })
  expect(style).toMatchObject({ label: custom.name, overflow: 'ellipsis', clipped: true })
  expect(style.inset).toBeGreaterThanOrEqual(32)
  await choose(tab, '')
  await expect.poll(layout).toEqual({ ...expected, label: 'Lãng phí' })
  const inherited = await tab.evaluate(() => {
    const doc = chrome.extension.getViews({ type: 'popup' })[0].document
    const picker = doc.querySelector<HTMLSelectElement>('.rule-actions select')!
    return [
      picker.title,
      picker.getAttribute('aria-label'),
      doc.querySelector('.undo-rule')?.textContent,
      doc.querySelector('.over-budget')?.textContent,
      doc.querySelector('.daily-usage progress')?.getAttribute('aria-valuetext'),
    ]
  })
  expect(inherited).toEqual([
    'Theo trang web (Lãng phí)',
    'Danh mục · Theo trang web',
    'Hoàn tác',
    'Đã vượt',
    'Vượt hạn mức 18 giây',
  ])
  expect((await status(tab)).settings.rules.at(-1)).toEqual({ ...rule, category: null, guard: 'off' })
})

function toolbar(tab: Page) {
  return tab.evaluate(() => {
    const popup = chrome.extension.getViews({ type: 'popup' })[0]?.document
    const root = popup?.querySelector('.quick-rule[aria-busy="false"]')
    if (!root) return
    return {
      title: root.querySelector('.source-title')?.textContent,
      category: root.querySelector(
        '.source-category, .rule-actions select selectedcontent, .rule-actions select option:checked',
      )?.textContent,
      choices: Array.from(
        root.querySelectorAll<HTMLOptionElement>('.rule-actions select option'),
        (option) => [option.value, option.selected],
      ),
      focus: popup?.activeElement?.matches('.rule-actions select') ? 'category' : undefined,
      retry: !!root.querySelector('.source-pending button:enabled'),
      edit: !!root.querySelector('[aria-label="Edit rule"]:enabled'),
      undo: !!root.querySelector('[aria-label="Undo"]:enabled'),
      controls: root.querySelectorAll('[role=switch],fieldset').length,
      warning: root.querySelector('.source-pending')?.textContent,
      alert: root.querySelector('[role=alert]')?.textContent,
      draft: root.querySelector<HTMLSelectElement>('form select')?.value,
      text: root.textContent,
    }
  })
}

function click(tab: Page, selector: string) {
  return tab.evaluate((selector) => {
    const root = chrome.extension.getViews({ type: 'popup' })[0].document
    root.querySelector<HTMLElement>(selector)!.click()
  }, selector)
}

test('a Facebook Page can be marked Valuable before its header loads and stays verified on scroll', async ({
  app,
}) => {
  const { tab, open, context } = app
  await protect(app)
  const { settings } = await enable(tab)
  await sourcePlayer(context)
  const page = await open(site + '/Studio.Lab?_rdc=1&_rdr#')
  await page.evaluate(() => {
    document.title = 'Facebook'
    document.querySelector('h1')!.remove()
    document.querySelector('main a')!.remove()
    document
      .querySelector('[role=feed]')!
      .insertAdjacentHTML('afterbegin', '<h2><a href="/studio.lab">Post author</a></h2>')
  })
  await expectLocked(page)
  await openPopup(tab)
  await expect.poll(() => toolbar(tab)).toMatchObject({ title: '@studio.lab', edit: true, controls: 0 })
  await choose(tab, 'valuable')
  await expect
    .poll(() => toolbar(tab))
    .toMatchObject({
      category: 'Valuable',
      undo: true,
      controls: 0,
      warning: expect.stringContaining('Wasted'),
    })
  const saved = await status(tab)
  expect(saved.settings.rules).toEqual([
    ...settings.rules,
    { ...rule, id: expect.any(String), value: 'profile:studio.lab' },
  ])
  expect(saved.sourceNames?.['profile:studio.lab']).toBeUndefined()
  await expectLocked(page)
  await page.evaluate(() => {
    document.querySelector('main')!.insertAdjacentHTML(
      'afterbegin',
      `
      <div><div><span><div role="button">Reading Room&nbsp;</div></span></div>
        <div><span><a href="/studio.lab/followers/">Followers</a>
          <a href="/studio.lab/following/">Following</a></span></div></div>
      <div style="position:sticky;top:0"><div role="tablist">
        <a role="tab" aria-selected="true" href="/studio.lab/">All</a>
        <a role="tab" aria-selected="false" href="/studio.lab/about">About</a>
      </div></div>`,
    )
  })
  const verified = { title: 'Reading Room', category: 'Valuable', controls: 2 }
  await expect.poll(() => toolbar(tab)).toMatchObject(verified)
  await expect(page.locator('attention-video-gate')).toHaveCount(0)
  expect((await status(tab)).sourceNames?.['profile:studio.lab']).toBe('Reading Room')
  await closePopup(tab)
  await page.bringToFront()
  await page.evaluate(() => {
    document.querySelectorAll('[role=tab]').forEach((el) => {
      el.removeAttribute('href')
      el.setAttribute('aria-hidden', 'true')
    })
    document
      .querySelector('[role=tablist]')!
      .insertAdjacentHTML('afterend', '<a href="/studio.lab">Reading Room</a>')
  })
  await expect(page.locator('video')).toHaveCSS('opacity', '1')
  // A segment is written at the next observation, after the first heartbeat.
  await expect
    .poll(async () => (await ledger(tab)).segments.at(-1)?.decision.group, { timeout: 15000 })
    .toBe('valuable')
  await openPopup(tab)
  await expect.poll(() => toolbar(tab)).toMatchObject(verified)
  await closePopup(tab)
  await page.bringToFront()
  const name = page.locator('[role=button]').first()
  await name.evaluate((el) => (el.style.opacity = '0'))
  await expectLocked(page)
  await name.evaluate((el) => (el.style.opacity = '1'))
  await expect(page.locator('attention-video-gate')).toHaveCount(0)
  await name.evaluate((el) => (el.textContent = 'Another source'))
  await expectLocked(page)
  await name.evaluate((el) => (el.textContent = 'Reading Room'))
  await expect(page.locator('attention-video-gate')).toHaveCount(0)
  await page.evaluate(() => history.pushState({}, '', '/someone.else'))
  await expectLocked(page)
  await openPopup(tab)
  await expect.poll(() => toolbar(tab)).toMatchObject({ title: '@someone.else', edit: true, controls: 0 })
  expect((await toolbar(tab))?.text).not.toContain('Reading Room')
  await closePopup(tab)
  const report = await open('newtab.html#insights/settings')
  await button(report, 'Rules').click()
  await report.getByLabel('Find a rule').fill('Reading Room')
  const source = report.locator('.ai-list button')
  await expect(source).toContainText('Facebook Page or profile')
  await source.click()
  await expect(report.getByRole('link', { name: 'Open Page or profile' })).toHaveAttribute(
    'href',
    'https://www.facebook.com/studio.lab',
  )
  await capture(report, 'facebook-page-rule')
})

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
      title: expect.stringMatching(/^(Team|Design Lab)$/),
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

test('the popup rechecks a loading group and switches its category in one menu both ways', async ({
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
    ['', false],
    ['valuable', true],
    ['wasted', false],
    ['neutral', false],
    ['unclassified', false],
  ])
  await choose(tab, 'wasted')
  await expect.poll(() => toolbar(tab)).toMatchObject({ category: 'Wasted', undo: true })
  await expectLocked(page)
  expect((await toolbar(tab))?.choices).toEqual([
    ['', false],
    ['valuable', false],
    ['wasted', true],
    ['neutral', false],
    ['unclassified', false],
  ])
  await choose(tab, 'valuable')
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
  await click(tab, 'form > div [type=button]')
  await expect.poll(() => toolbar(tab)).toMatchObject({ title: 'Other', edit: true })
  await choose(tab, 'valuable')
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
      title: expect.stringMatching(/^(Team|Design Lab)$/),
      category: 'Valuable',
      edit: true,
      controls: 0,
      warning: expect.stringMatching(/Reload/),
    })
  await choose(tab, 'wasted')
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
  await click(tab, '[aria-label="Retry"]')
  await expect.poll(() => toolbar(tab)).toMatchObject({ title: 'Design Lab', controls: 2, retry: false })
  await tab.evaluate(() => {
    const doc = chrome.extension.getViews({ type: 'popup' })[0].document
    doc.querySelector<HTMLSelectElement>('.rule-actions select')!.focus()
  })
  nativeKeys('space', 'Down', 'Escape')
  await expect
    .poll(() => toolbar(tab))
    .toMatchObject({ focus: 'category', category: 'Valuable', undo: false })
  nativeKeys('space', 'Down', 'Return')
  await expect.poll(() => toolbar(tab)).toMatchObject({ focus: 'category', category: 'Wasted', undo: true })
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
      const picker = root.querySelector<HTMLSelectElement>('.rule-actions select')!
      picker.value = 'wasted'
      picker.dispatchEvent(new Event('change', { bubbles: true }))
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
    await choose(tab, 'wasted')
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
