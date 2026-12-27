import {
  chromium,
  expect,
  test as base,
  type BrowserContext,
  type CDPSession,
  type Page,
  type Locator,
} from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import type { AppState } from '../../src/core/contracts'

export { expect }
export const bundle = resolve(process.env.ATTENTION_BUNDLE ?? '.output/chrome-mv3')

interface Extension {
  context: BrowserContext
  url: string
  tab: Page
  open: (path: string) => Promise<Page>
}

export const test = base.extend<{ app: Extension; publicInternet: boolean }>({
  publicInternet: [false, { option: true }],
  app: async ({ publicInternet }, use) => {
    if (process.env.ATTENTION_TEST_DISPLAY !== 'isolated')
      throw Error('Run pnpm e2e on a private Xvfb display')
    if (!existsSync(resolve(bundle, 'manifest.json')))
      throw Error('Build the extension first with pnpm build')
    const context = await chromium.launchPersistentContext('', {
      executablePath: process.env.CHROMIUM_PATH,
      headless: false,
      locale: 'en-US',
      viewport: { width: 1440, height: 900 },
      args: [
        '--disable-extensions-except=' + bundle,
        '--load-extension=' + bundle,
        '--ozone-platform=x11',
        '--no-first-run',
        // Browser-initiated navigations can precede Playwright's first
        // route handler in a newly created tab. Only live tests need DNS.
        ...(publicInternet ? [] : ['--host-resolver-rules=MAP * ~NOTFOUND']),
        '--autoplay-policy=no-user-gesture-required',
      ],
    })
    const errors: string[] = []
    function watch(page: Page) {
      page.on('pageerror', (e) => {
        if (e.stack?.includes('chrome-extension://') || /^(chrome|chrome-extension):/.test(page.url()))
          errors.push(e.message)
      })
    }
    context.on('page', watch)
    try {
      const worker =
        context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker', { timeout: 10_000 }))
      const url = new URL(worker.url()).protocol + '//' + new URL(worker.url()).host + '/'
      const tab = context.pages()[0] ?? (await context.newPage())
      watch(tab)
      await tab.goto('chrome://newtab/')
      await expect(tab.locator('.attention-dashboard')).toBeVisible()
      const open = async (path: string) => {
        const page = await context.newPage()
        await page.goto(path.includes('://') ? path : url + path)
        return page
      }
      await use({ context, url, tab, open })
      expect(errors, 'Errors in extension pages or scripts').toEqual([])
    } finally {
      await context.close()
    }
  },
})

export async function state(page: Page): Promise<AppState> {
  return page.evaluate(async () => (await chrome.runtime.sendMessage({ kind: 'read' })).data)
}

export function button(page: Page | Locator, name: string) {
  return page.getByRole('button', { name, exact: true })
}

export async function chooseVietnamese(popup: Page) {
  const vietnamese = popup.getByRole('radio', { name: 'Tiếng Việt' })
  await vietnamese.click()
  await expect(vietnamese).toBeChecked()
}

export async function openSettings(page: Page) {
  await button(page, 'Settings').click()
  await button(page.getByRole('dialog'), 'Settings').click()
}

export async function setGoal(page: Page, text: string, url?: string) {
  const prompt = page.getByRole('textbox', { name: 'What is your main goal for today?' })
  await prompt.fill(text)
  await prompt.press('Enter')
  if (url) {
    await button(page, 'Goal options').click()
    await page.getByRole('menuitem', { name: 'Add work link' }).click()
    const input = page.getByRole('textbox', { name: 'Work link' })
    await input.fill(url)
    await input.press('Enter')
  }
  await expect(button(page, 'Start now')).toBeVisible()
}

function nativeInput(...args: string[]) {
  if (
    process.env.ATTENTION_TEST_DISPLAY !== 'isolated' ||
    !process.env.DISPLAY ||
    process.env.WAYLAND_DISPLAY
  ) {
    throw Error('Native input requires the isolated test display')
  }
  execFileSync('xdotool', args, { timeout: 2500 })
}

export function nativeKeys(...keys: string[]) {
  nativeInput('key', '--delay', '90', ...keys)
}

// A browser action is a separate native window, outside the Playwright page.
export async function clickToolbar(tab: Page, selector: string) {
  const point = () =>
    tab.evaluate((selector) => {
      const win = chrome.extension.getViews({ type: 'popup' })[0]
      const el = win?.document.querySelector(selector)
      const rect = el?.getBoundingClientRect()
      if (!rect?.width || !rect.height) return
      const x = rect.left + rect.width / 2
      const y = rect.top + rect.height / 2
      if (x < 0 || y < 0 || x >= win.innerWidth || y >= win.innerHeight) return
      return [Math.round(win.screenX + x), Math.round(win.screenY + y)]
    }, selector)
  await expect.poll(point).toBeDefined()
  const [x, y] = (await point())!
  nativeInput('mousemove', String(x), String(y), 'click', '1')
}

// A programmatically opened tab can leave the address bar selected.
// Require real page focus before timing a foreground video.
export async function focusPlayer(page: Page, session: CDPSession) {
  await session.send('Emulation.setFocusEmulationEnabled', { enabled: false })
  if (!(await page.evaluate(() => document.hasFocus()))) nativeKeys('Escape')
  await expect.poll(() => page.evaluate(() => document.hasFocus())).toBe(true)
}

// Neither Chrome UI nor a closed shadow tree can be controlled with a page locator.
export async function permission(control: Locator, grant = true) {
  const page = control.page()
  await page.bringToFront()
  await control.click()
  await page.waitForTimeout(620)
  nativeKeys(...(grant ? ['Tab', 'Return'] : ['Escape']))
}

export async function protect(app: Extension) {
  const popup = await app.open('popup.html')
  await popup.getByRole('button', { name: 'Choose sites to filter' }).click()
  const facebookSwitch = popup.getByRole('switch', { name: 'Facebook', exact: true })
  await permission(facebookSwitch)
  await expect(popup.getByRole('status')).toContainText('Filtering 1 site')
  await popup.close()
}

// The host fills the feed column. Only the section inside its closed shadow is painted.
export async function feedBounds(session: CDPSession) {
  const { root } = await session.send('DOM.getDocument', { depth: 1 })
  const { nodeId } = await session.send('DOM.querySelector', {
    nodeId: root.nodeId,
    selector: 'attention-feed',
  })
  const { node } = await session.send('DOM.describeNode', { nodeId, pierce: true, depth: 2 })
  const section = node.shadowRoots?.[0].children?.find((child) => child.localName === 'section')
  if (!section) throw Error('Missing feed card section')
  const { model } = await session.send('DOM.getBoxModel', { backendNodeId: section.backendNodeId })
  const [left, top, , , right, bottom] = model.border
  return { left, top, right, bottom, x: (left + right) / 2, y: (top + bottom) / 2 }
}

export async function accessible(page: Page) {
  const session = await page.context().newCDPSession(page)
  const tree = async () => (await session.send('Accessibility.getFullAXTree')).nodes
  const names = async () =>
    (await tree()).filter((node) => node.role?.value === 'button').map((node) => String(node.name?.value))
  async function point(name: string, role = 'button') {
    const node = (await tree()).find((n) => n.role?.value === role && n.name?.value === name)
    if (!node?.backendDOMNodeId) throw Error('Missing ' + role + ' ' + name)
    const { model } = await session.send('DOM.getBoxModel', { backendNodeId: node.backendDOMNodeId })
    return { x: (model.border[0] + model.border[4]) / 2, y: (model.border[1] + model.border[5]) / 2 }
  }
  const click = async (name: string, delay = 0) => {
    const { x, y } = await point(name)
    await page.mouse.click(x, y, { delay })
  }
  const seconds = async () => {
    const timer = (await names()).find((name) => /^\d\d:\d\d$/.test(name))
    return timer ? Number(timer.slice(0, 2)) * 60 + Number(timer.slice(3)) : null
  }
  return { tree, names, click, seconds, session, point }
}

export async function capture(page: Page, name: string) {
  if (!process.env.ATTENTION_SCREENSHOTS) return
  const directory = resolve(process.env.ATTENTION_SCREENSHOTS)
  mkdirSync(directory, { recursive: true })
  await page.evaluate(() => document.fonts.ready.then(() => true))
  // Playwright fast-forwards every finite animation when disabling them. That
  // would paint a full arc and leave a running focus session out of sync.
  const clock = await page.locator('main .ad-arc-progress').count()
  if (clock)
    await page.evaluate(() =>
      Promise.allSettled(
        document
          .getAnimations()
          .filter((a) => !a.id.startsWith('focus-'))
          .map((a) => a.finished),
      ),
    )
  await page.screenshot({ path: resolve(directory, name + '.png'), animations: clock ? 'allow' : 'disabled' })
}
