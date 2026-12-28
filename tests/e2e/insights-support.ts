import type { Page } from '@playwright/test'
import { expect, nativeKeys } from './browser'
import type { Command, InsightStatus } from '../../src/insights/protocol'
import type { Settings, History, Rule, Segment, Delivery } from '../../src/insights/types'
import { dayKey } from '../../src/insights/dates'

export async function command<T>(tab: Page, body: Command): Promise<T> {
  const reply = await tab.evaluate(async (body) => {
    if (body.op !== 'save') return chrome.runtime.sendMessage({ kind: 'insights', body })
    const token = crypto.randomUUID()
    function receive(
      m: { kind: string; token: string; origins: string[]; remove: string[] },
      sender: chrome.runtime.MessageSender,
      reply: (ok: boolean) => void,
    ) {
      if (m.kind === 'insights-restore' && m.token === token && !sender.tab) {
        chrome.permissions
          .remove({ origins: m.remove })
          .then(() => chrome.permissions.request({ origins: m.origins }))
          .then(reply, () => reply(false))
        return true
      }
    }
    chrome.runtime.onMessage.addListener(receive)
    try {
      return await chrome.runtime.sendMessage({ kind: 'insights', body: { ...body, token } })
    } finally {
      chrome.runtime.onMessage.removeListener(receive)
    }
  }, body)
  expect(reply, reply?.error).toMatchObject({ ok: true })
  return reply.data
}
export function chooseCategory(tab: Page, value: string) {
  return tab.evaluate((value) => {
    const popup = chrome.extension.getViews({ type: 'popup' })[0]
    const field = popup.document.querySelector<HTMLSelectElement>('.quick-rule select:enabled')!
    field.value = value
    if (field.selectedIndex < 0) throw new Error('Unknown category')
    field.dispatchEvent(new Event('change', { bubbles: true }))
  }, value)
}

export const status = (tab: Page) => command<InsightStatus>(tab, { op: 'status' })
export const today = dayKey(Date.now())
export const ledger = (tab: Page) =>
  command<History & { generation: number }>(tab, { op: 'query', range: { from: today, to: today } })
export const save = (tab: Page, settings: Settings) =>
  command<InsightStatus>(tab, { op: 'save', change: { settings } })
export const site = 'https://web.facebook.com'
export const team =
  '<div role="main"><h1>Team</h1><div role="tablist"><a role="tab" aria-selected="true" href="/groups/team/">Group</a></div><div role="feed">Members only</div></div>'
export const rule: Rule = {
  kind: 'scope',
  site: 'facebook.com',
  value: 'group:team',
  category: 'valuable',
  id: 'team',
  feed: 'inherit',
  guard: 'inherit',
}
export async function grant(tab: Page, all = false, notify = false) {
  await tab.bringToFront()
  const request = tab.evaluate(
    async ({ all, notify }) =>
      chrome.permissions.request({
        origins: all
          ? ['http://*/*', 'https://*/*']
          : ['http://*.facebook.com/*', 'https://*.facebook.com/*'],
        permissions: notify ? ['idle', 'notifications'] : ['idle'],
      }),
    { all, notify },
  )
  const completed = await Promise.race([request.then(() => true), tab.waitForTimeout(750).then(() => false)])
  if (!completed) nativeKeys('Tab', 'Return')
  expect(await request).toBe(true)
}
export async function enable(tab: Page, all = false, notify = false) {
  const { settings } = await status(tab)
  await grant(tab, all, notify)
  return save(tab, {
    ...settings,
    mode: all ? 'all' : 'selected',
    include: ['facebook.com'],
    enabled: true,
    rules: [...settings.rules, rule],
    notifications: notify,
  })
}
export async function restart(tab: Page, origin: string) {
  const session = await tab.context().newCDPSession(tab)
  const { targetInfos } = await session.send('Target.getTargets')
  const worker = targetInfos.find((t) => t.type === 'service_worker' && t.url.startsWith(origin))
  expect(worker).toBeDefined()
  await session.send('Target.closeTarget', { targetId: worker!.targetId })
  await session.detach()
}

export async function seed(tab: Page, rows: Segment[], deliveries: Delivery[] = [], expire = false) {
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
