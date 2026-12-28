import type { Page } from '@playwright/test'
import { accessible, button, capture, expect, test } from './browser'
import {
  chooseCategory,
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
import { identify } from '../../src/insights/context'
import { midnight, minute } from '../../src/insights/dates'
import { exportRows } from '../../src/insights/export'
import { policy } from '../../src/insights/rules'
import type { PageContext, Segment, Settings } from '../../src/insights/types'

const id = '123456789012345'
const path = '/groups/' + id
const title = 'Design Studio Premium Lab & Playground'
const group = { ...rule, id: 'saved', value: 'group:' + id }
const nickname = 'Xưởng thiết kế'
const link = 'https://www.facebook.com' + path
const never =
  /123456789012345|987654321012345|876543210|\/groups\/|\/posts\/|group:|private query|private article/

function html(header = title, href = path) {
  return (
    '<title>' +
    header +
    ' | Facebook</title><main role="main"><h1>' +
    header +
    '</h1><div role="tablist"><a role="tab" aria-selected="true" href="' +
    href +
    '">Discussion</a></div><div role="feed"><article><h1>private article</h1></article></div></main>'
  )
}

function visits(settings: Settings, pages: PageContext[]): Segment[] {
  const start = midnight(today) + 9 * 60 * minute
  return pages.map((page, i) => {
    const decision = policy(settings)(page).decision
    return {
      id: 'row' + i,
      visit: 'visit' + i,
      chain: 'test',
      day: today,
      offset: new Date(start).getTimezoneOffset(),
      start: start + i * minute,
      end: start + (i + 1) * minute,
      decision,
      original: decision,
      page,
      media: page.area === 'reels' ? 'playing' : 'none',
      scopeVersion: settings.scopeVersion,
    }
  })
}

async function friendly(report: Page) {
  const content = report.getByRole('dialog')
  await expect(content).toBeVisible()
  const display = await content.evaluate((root) =>
    [
      root.textContent,
      ...[...root.querySelectorAll('[title],[aria-label],[placeholder]')].flatMap((el) =>
        ['title', 'aria-label', 'placeholder'].map((k) => el.getAttribute(k)),
      ),
    ].join(' '),
  )
  expect(display).not.toMatch(never)
  // A real link keeps its destination, which is checked separately below.
  // Verify what is presented to the user, including accessible names and hints.
  const ax = await accessible(report)
  try {
    const nodes = await ax.tree()
    expect(nodes.flatMap((n) => [n.name?.value, n.description?.value]).join(' ')).not.toMatch(never)
  } finally {
    await ax.session.detach()
  }
  expect(await content.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
}

test('saved group names survive a restart and are shared by Rules, Activity, ranking and the toolbar only', async ({
  app,
}) => {
  const { tab, open, context, url } = app
  const { settings } = await enable(tab)
  const current = await save(tab, { ...settings, rules: [...settings.rules.slice(0, -1), group] })
  const pages = [path, path + '/posts/876543210'].map((address) =>
    identify(new URL(site + address), group.value),
  )
  await seed(tab, visits(current.settings, pages))
  const activity = await open('newtab.html#insights/activity')
  const search = activity.getByLabel('Find a visit')
  await search.fill('unnamed group')
  const results = activity.locator('.ai-item')
  await expect(results).toHaveCount(2)
  await context.route(site + '/**', (r) => r.fulfill({ contentType: 'text/html', body: html() }))
  const source = await open(site + path + '?ref=private%20query')
  await expect.poll(async () => (await status(tab)).sourceNames).toEqual({ [group.value]: title })
  await activity.bringToFront()
  await expect(search).toHaveValue('unnamed group')
  await expect(results).toHaveCount(0)
  await search.fill('design studio')
  await expect(results.filter({ hasText: 'Facebook post' })).toHaveCount(1)
  await activity.close()
  await tab.bringToFront()
  await restart(tab, url)
  const after = await status(tab)
  expect(after.sourceNames).toEqual({ [group.value]: title })
  expect(after.settings).toEqual(current.settings)
  const report = await open('newtab.html#insights/settings')
  const dialog = report.getByRole('dialog')
  await button(report, 'Rules').click()
  const row = report.locator('.ai-list button')
  await expect(row.filter({ hasText: title })).toContainText('Facebook group')
  await friendly(report)
  await capture(report, 'rules-source')
  await row.filter({ hasText: title }).click()
  await expect(report.getByRole('link', { name: 'Open group' })).toHaveAttribute('href', link)
  await expect(report.getByRole('link', { name: 'Open group' })).toHaveAttribute('rel', /noopener/)
  await friendly(report)
  await capture(report, 'rules-edit')
  const name = report.getByLabel('Name in Attention')
  await name.fill(id)
  await expect(button(report, 'Save rule')).toBeDisabled()
  await name.fill(nickname)
  await button(report, 'Save rule').click()
  await expect(row.filter({ hasText: nickname })).toBeVisible()
  await report.getByLabel('Find a rule').fill('xuong thiet ke')
  await expect(row).toHaveCount(1)
  await expect(row).toContainText(nickname)
  await button(dialog, 'Overview').click()
  await report.getByLabel('Rank by').selectOption('page')
  await expect(report.locator('.ai-rank')).toContainText(nickname)
  await friendly(report)
  await button(dialog, 'Activity').click()
  await report.getByLabel('Find a visit').fill('xuong thiet ke')
  const post = report.locator('.ai-item').filter({ hasText: 'Facebook post' }).first()
  await expect(post).toContainText(nickname)
  await post.locator('button').first().click()
  await expect(post.locator('dd').first()).toContainText(nickname)
  await expect(post.locator('dd').last()).toContainText(nickname)
  await friendly(report)
  await capture(report, 'source-activity')
  await button(post, 'Set a rule').click()
  const targets = report.getByLabel('Apply to')
  await expect(targets.locator('option:checked')).toContainText(nickname)
  await friendly(report)
  await button(report, 'Cancel').click()
  await source.bringToFront()
  await tab.evaluate(() => chrome.action.openPopup())
  const popup = () =>
    tab.evaluate(() => {
      const root = chrome.extension
        .getViews({ type: 'popup' })[0]
        ?.document.querySelector('.quick-rule[aria-busy=false]')
      const heading = root?.querySelector('strong')
      return { full: root?.textContent, title: heading?.textContent, tooltip: heading?.title }
    })
  await expect.poll(popup).toMatchObject({ title: nickname, tooltip: nickname })
  expect((await popup()).full).not.toMatch(never)
  await chooseCategory(tab, 'neutral')
  await expect
    .poll(async () => (await status(tab)).settings.rules.at(-1))
    .toEqual({ ...group, nickname, category: 'neutral' })
  await tab.evaluate(() => chrome.extension.getViews({ type: 'popup' })[0].close())
  await tab.bringToFront()
  const history = await ledger(tab)
  expect(history.segments.length).toBeGreaterThan(1)
  expect(JSON.stringify(history)).not.toMatch(/Xưởng|Design Studio|private article/)
  expect(JSON.stringify(exportRows(history))).not.toMatch(never)
  const latest = (await status(tab)).settings
  const removed = await save(tab, { ...latest, rules: latest.rules.filter((r) => r.id !== group.id) })
  expect(removed.sourceNames).toEqual({})
  await restart(tab, url)
  expect((await status(tab)).sourceNames).toEqual({})
})

test('a saved Reel reached through two groups keeps one total without crediting the first group', async ({
  app: { tab, open },
}) => {
  const { settings } = await enable(tab)
  const source = { ...group, nickname: 'Design Lab' }
  const other = { ...rule, nickname: 'Reading Club' }
  const clip = new URL(site + '/reel/876543210')
  const next = new URL(site + '/reel/876543211')
  const named = new URL(site + '/reel/876543212')
  const exact = { ...rule, id: 'clip', kind: 'page' as const, value: named.pathname, nickname: 'Tutorial' }
  const current = await save(tab, { ...settings, rules: [source, other, exact] })
  const pages = [
    identify(clip, source.value, path),
    identify(clip, other.value, '/groups/team'),
    identify(next, source.value, path),
    identify(named),
    identify(named, source.value, path),
  ]
  expect(pages.map((page) => page.scope)).toEqual([
    source.value,
    other.value,
    source.value,
    undefined,
    source.value,
  ])
  await seed(tab, visits(current.settings, pages))
  const report = await open('newtab.html#insights/overview')
  const ranking = report.locator('.ai-rank button')
  await report.getByLabel('Rank by').selectOption('page')
  await expect(ranking).toHaveCount(3)
  await expect(ranking.filter({ hasText: 'Tutorial' })).toContainText(
    'Tutorial · Facebook Reel · Multiple sources',
  )
  const combined = ranking.filter({ hasText: /^Facebook Reel/ })
  await expect(combined).toContainText('Facebook Reel · Multiple sources')
  await expect(combined).not.toContainText(/Design Lab|Reading Club/)
  await expect(combined.locator('span').last()).toHaveText('2m')
  await expect(ranking.last()).toContainText('Design Lab · Facebook Reel')
  await friendly(report)
  await combined.click()
  await expect(report.locator('.ai-item')).toHaveCount(2)
  for (const name of [source.nickname, other.nickname])
    await expect(report.locator('.ai-item').filter({ hasText: name })).toHaveCount(1)
})

test('an old numeric rule is recoverable without leaking IDs, and name storage can be turned off', async ({
  app,
}) => {
  const { tab, context, open, url } = app
  const { settings } = await enable(tab)
  const other = { ...group, id: 'other', value: 'group:987654321012345' }
  const legacy = { ...settings, rules: [...settings.rules.slice(0, -1), other, group] }
  delete legacy.rememberNames
  await save(tab, legacy)
  const report = await open('newtab.html#insights/settings')
  await button(report, 'Rules').click()
  const rows = report.locator('.ai-list button')
  await expect(rows.filter({ hasText: 'Unnamed group' })).toHaveCount(2)
  await friendly(report)
  await rows.filter({ hasText: 'Unnamed group (1)' }).click()
  await expect(report.getByRole('link', { name: 'Open group' })).toHaveAttribute('href', link)
  await friendly(report)
  const draft = report.getByLabel('Name in Attention')
  await draft.fill('Work in progress')
  await context.route(site + '/**', (r) => r.fulfill({ contentType: 'text/html', body: html() }))
  const source = await open(site + path)
  await expect.poll(async () => (await status(tab)).sourceNames).toEqual({ [group.value]: title })
  await source.evaluate(() => {
    history.pushState({}, '', '/groups/987654321012345')
    document.querySelector('[role=tab]')!.setAttribute('href', '/groups/987654321012345')
    document.title = 'Different source | Facebook'
  })
  await tab.evaluate(() => chrome.action.openPopup())
  const heading = () =>
    tab.evaluate(
      () =>
        chrome.extension.getViews({ type: 'popup' })[0]?.document.querySelector('.source-title')?.textContent,
    )
  await expect.poll(heading).toBe('Unnamed group')
  expect((await status(tab)).sourceNames).toEqual({ [group.value]: title })
  await tab.evaluate(() => chrome.extension.getViews({ type: 'popup' })[0].close())
  await report.bringToFront()
  await expect(draft).toHaveValue('Work in progress')
  await expect(report.locator('.ai-rule-target')).toContainText(title)
  await button(report, 'Cancel').click()
  await expect(rows.filter({ hasText: title })).toBeVisible()
  await report.getByLabel('Remember source names on this device').uncheck()
  await expect.poll(async () => (await status(tab)).sourceNames).toEqual({})
  await expect(report.getByLabel('Remember source names on this device')).not.toBeChecked()
  await expect(rows.filter({ hasText: 'Unnamed group' })).toHaveCount(2)
  await restart(tab, url)
  await source.bringToFront()
  await source.goto(site + path)
  await tab.evaluate(() => chrome.action.openPopup())
  await expect.poll(heading).toBe(title)
  const off = await status(tab)
  expect(off.settings.rememberNames).toBe(false)
  expect(off.sourceNames).toEqual({})
  expect(off.settings.rules).toEqual(legacy.rules)
})

test('a full list stays searchable and returns to the edited rule by keyboard', async ({ app }) => {
  const { tab, open } = app
  const { settings } = await enable(tab)
  const extra = Array.from({ length: 1000 - settings.rules.length }, (_, i) => ({
    ...group,
    id: 'studio' + i,
    value: 'group:' + (100000000000000 + i),
    nickname: i === 996 ? nickname : 'Studio ' + String(i).padStart(3, '0'),
  }))
  const full = await save(tab, { ...settings, rules: [...settings.rules, ...extra] })
  await app.context.route(site + '/**', (r) => r.fulfill({ contentType: 'text/html', body: html() }))
  const source = await open(site + path)
  await tab.evaluate(() => chrome.action.openPopup())
  const card = () =>
    tab.evaluate(() => {
      const root = chrome.extension
        .getViews({ type: 'popup' })[0]
        ?.document.querySelector('.quick-rule[aria-busy=false]')
      return {
        name: root?.querySelector('.source-title')?.textContent,
        category: root?.querySelector('select')?.value,
        error: root?.querySelector('[role=alert]')?.textContent,
      }
    })
  await expect.poll(card).toMatchObject({ name: title, category: '' })
  await chooseCategory(tab, 'neutral')
  await expect.poll(card).toMatchObject({ category: '', error: expect.stringContaining('Settings › Rules') })
  expect((await status(tab)).settings.revision).toBe(full.settings.revision)
  await tab.evaluate(() => chrome.extension.getViews({ type: 'popup' })[0].close())
  await source.close()
  const page = await open('newtab.html#insights/settings')
  await button(page, 'Rules').click()
  const rows = page.locator('.ai-rules > button')
  const search = page.getByLabel('Find a rule')
  const next = button(page, 'Next page')
  await expect(rows).toHaveCount(20)
  await expect(button(page, 'Add rule')).toBeDisabled()
  await capture(page, 'rules-full')
  await next.press('Enter')
  await expect(rows.first()).toContainText('Studio 017')
  await expect(search).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('group', { name: 'Rule results 21–40' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(rows.first()).toBeFocused()
  await search.fill('xuong thiet ke')
  await expect(rows).toHaveCount(1)
  await expect(rows).toContainText(nickname)
  await expect(next).toHaveCount(0)
  await rows.press('Enter')
  await button(page, 'Cancel').press('Enter')
  await expect(search).toHaveValue('xuong thiet ke')
  await expect(rows).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Edit rule' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(rows).toBeFocused()
  await search.clear()
  await expect(rows.first()).toContainText('Studio 017')
  await search.fill('studio 0')
  await next.press('Enter')
  await expect(rows.first()).toContainText('Studio 020')
  await rows.last().press('Enter')
  await page.getByLabel('Name in Attention').fill('Studio 039 design')
  await button(page, 'Save rule').click()
  await expect(search).toHaveValue('studio 0')
  await expect(rows.last()).toContainText('Studio 039 design')
  await expect(rows.last()).toBeFocused()
  await expect(rows.last()).toBeInViewport()
  await rows.last().press('Enter')
  await page.getByLabel('Name in Attention').fill('Workshop')
  await button(page, 'Save rule').click()
  await expect(search).toBeFocused()
  await expect(search).toHaveValue('studio 0')
  await search.fill('workshop')
  await rows.press('Enter')
  await page.getByLabel('Name in Attention').fill('Unfinished name')
  await button(page, 'Remove rule').click()
  const confirmation = page.getByRole('heading', { name: 'Remove this rule?' })
  await expect(confirmation).toBeFocused()
  await expect(page.locator('.ai-rule-target')).toContainText('Workshop')
  await expect(page.getByText('Saved on this device')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(page.getByLabel('Name in Attention')).toHaveValue('Unfinished name')
  await button(page, 'Remove rule').click()
  await expect(confirmation).toBeFocused()
  await capture(page, 'rules-remove')
  await button(page, 'Confirm removal').click()
  await expect(search).toBeFocused()
  await expect(page.getByText('No matching rules.')).toBeVisible()
  await search.clear()
  await expect(button(page, 'Add rule')).toBeEnabled()
  await expect(rows).toHaveCount(20)
})
