import { test, expect, state } from '../e2e/browser'
import type { Page } from '@playwright/test'
import { cpus } from 'node:os'
import { execFileSync } from 'node:child_process'

async function seed(tab: Page, count: number, running = false) {
  const data = await state(tab)
  data.revision++
  data.timer = running
    ? { id: 'bench-focus', phase: 'focus', durationMs: 1500000, remainingMs: 1500000, startedAt: Date.now() }
    : null
  data.quotes.lists = count
    ? [
        {
          id: 'bench',
          name: 'Bench',
          enabled: true,
          quotes: Array.from({ length: count }, (_, i) => ({ text: 'Sample ' + i, author: 'Author' })),
        },
      ]
    : []
  await tab.evaluate((attention) => chrome.storage.local.set({ attention }), data)
  await tab.waitForTimeout(200)
}

test('editor', async ({ app: { tab, open } }) => {
  for (const running of [false, true])
    for (const count of [10, 2000]) {
      await seed(tab, count, running)
      const page = await open('newtab.html#quotes')
      await page.locator('.af-row').filter({ hasText: 'Bench' }).getByRole('button').click()
      const edit = page.getByRole('menuitem', { name: /Edit/ })
      await edit.evaluate((node) =>
        node.addEventListener(
          'click',
          () => {
            performance.mark('editor-open')
            function measured() {
              if (!document.querySelector('.af-quotes textarea')?.getClientRects().length) {
                requestAnimationFrame(measured)
                return
              }
              performance.measure('editor-ready', 'editor-open')
            }
            requestAnimationFrame(measured)
          },
          { once: true },
        ),
      )
      await edit.click()
      const field = page.locator('.af-quotes textarea').first()
      await field.focus()
      const samples = await field.evaluate(async () => {
        const results = []
        for (let i = 0; i < 20; i++) {
          const start = performance.now()
          document.execCommand('insertText', false, 'x')
          const sync = performance.now() - start
          await new Promise(requestAnimationFrame)
          results.push([sync, performance.now() - start])
        }
        return results
      })
      expect(await field.inputValue()).toContain('x'.repeat(20))
      // Count committed textarea props independently of the timing samples.
      // This probe is specific to the pinned React DOM build.
      const updated = await field.evaluate(async (el) => {
        const nodes = Array.from(document.querySelectorAll('.af-quotes textarea'))
        const key = Object.keys(el).find((name) => name.startsWith('__reactProps$'))
        if (!key) throw Error('React DOM props unavailable')
        const props = () => nodes.map((node) => Reflect.get(node, key))
        const before = props()
        await new Promise((resolve) => setTimeout(resolve, 1150))
        const waiting = props()
        document.execCommand('insertText', false, 'ế')
        await new Promise(requestAnimationFrame)
        return {
          idle: waiting.filter((value, i) => value !== before[i]).length,
          input: props().filter((value, i) => value !== waiting[i]).length,
        }
      })
      expect(await field.inputValue()).toContain('ế')
      const ready = await page.evaluate(() => performance.getEntriesByName('editor-ready')[0].duration)
      const mounted = await page.locator('.af-quotes textarea').count()
      expect(updated).toEqual({ idle: 0, input: 1 })
      console.log('EDITOR', JSON.stringify({ count, running, ready, mounted, updated, samples }))
      await page.close()
    }
})

test('opening', async ({ app: { tab, context, url } }) => {
  console.log(
    'HOST',
    execFileSync('git', ['rev-parse', 'HEAD']).toString().trim(),
    cpus()[0].model,
    tab.viewportSize(),
    context.browser()?.version(),
  )
  const cdp = await context.newCDPSession(tab)
  const workerTarget = async () =>
    (await cdp.send('Target.getTargets')).targetInfos.find(
      (t) => t.type === 'service_worker' && t.url.startsWith(url),
    )
  for (let round = 0; round < 20; round++)
    for (const count of round % 2 ? [2000, 0] : [0, 2000]) {
      await seed(tab, count)
      for (const path of ['popup.html', 'newtab.html'])
        for (const cold of [false, true]) {
          const page = await context.newPage()
          if (cold) {
            // Let Chrome finish activation messages before stopping the worker.
            await page.waitForTimeout(120)
            const target = await workerTarget()
            expect(target).toBeDefined()
            await cdp.send('Target.closeTarget', { targetId: target!.targetId })
            await expect.poll(workerTarget, { intervals: [10, 20, 50] }).toBeUndefined()
          }
          await page.goto(url + path)
          const ready = await page.evaluate(
            async (selector) => {
              while (!document.querySelector(selector)?.getClientRects().length)
                await new Promise(requestAnimationFrame)
              return performance.now()
            },
            path === 'popup.html' ? '.summary:enabled' : '#ad-goal:enabled',
          )
          console.log('OPEN', JSON.stringify({ round, path, cold, count, ready }))
          await page.close()
        }
    }
})

test('saves', async ({ app: { tab, open, context, url } }) => {
  const worker = context.serviceWorkers()[0]
  await worker.evaluate(() => {
    const api = chrome.scripting
    const original = api.getRegisteredContentScripts.bind(api)
    Object.assign(globalThis, { syncs: 0 })
    Object.assign(api, {
      getRegisteredContentScripts: () => {
        Reflect.set(globalThis, 'syncs', Reflect.get(globalThis, 'syncs') + 1)
        return original()
      },
    })
  })
  const pages = [tab]
  for (const scenario of [1, 5, 10, 'switch', 'windows']) {
    while (typeof scenario === 'number' && pages.length < scenario) pages.push(await open('newtab.html'))
    if (scenario === 'windows') {
      const event = context.waitForEvent('page')
      await tab.evaluate(
        (url) => chrome.windows.create({ url: url + 'newtab.html', width: 600, height: 600 }),
        url,
      )
      pages.push(await event)
    }
    const current = pages.at(-1)!
    await current.bringToFront()
    await current.locator('#ad-goal').waitFor()
    await current.keyboard.press('Escape')
    await current.keyboard.press('n')
    const notes = current.locator('textarea[aria-label=Notes]')
    await notes.waitFor()
    await current.waitForTimeout(500)
    await Promise.all(
      pages.map((page) =>
        page.evaluate(() => {
          if (!Reflect.has(window, 'messages')) {
            const send = chrome.runtime.sendMessage.bind(chrome.runtime)
            Object.assign(chrome.runtime, {
              sendMessage: async (message: { kind: string }) => {
                const result = await send(message)
                Reflect.get(window, 'messages').push([message.kind, JSON.stringify(result).length])
                return result
              },
            })
          }
          Object.assign(window, { messages: [] })
        }),
      ),
    )
    await worker.evaluate(() => Reflect.set(globalThis, 'syncs', 0))
    await notes.fill(String(scenario).padEnd(40000, 'x'))
    if (scenario === 'switch') await tab.bringToFront()
    await current.waitForTimeout(900)
    const messages = (
      await Promise.all(pages.map((page) => page.evaluate(() => Reflect.get(window, 'messages'))))
    ).flat()
    const syncs = await worker.evaluate(() => Reflect.get(globalThis, 'syncs'))
    expect((await state(tab)).notes).toEqual(String(scenario).padEnd(40000, 'x'))
    const popup = await open('popup.html')
    const size = await popup.evaluate(
      async () => JSON.stringify(await chrome.runtime.sendMessage({ kind: 'read' })).length,
    )
    console.log('SAVE', JSON.stringify({ scenario, messages, syncs, size }))
    await popup.close()
  }
})
