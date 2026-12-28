import type { Page } from '@playwright/test'
import { capture, expect, setGoal, state, test } from './browser'
import { restart } from './insights-support'

// A neutral extension document has storage access but no dashboard
// listeners. It cannot race the fixture by synchronizing the workspace.
async function dropProfile(tab: Page) {
  await tab.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const deletion = indexedDB.deleteDatabase('attention-profile')
        deletion.onsuccess = () => resolve()
        deletion.onerror = () => reject(deletion.error)
      }),
  )
}

test('an interrupted workspace migration keeps edits and hidden quotes across restarts and upgrades', async ({
  app: { tab, url },
}) => {
  await setGoal(tab, 'Finish the draft')
  const original = await state(tab)
  await tab.goto(url + 'manifest.json')
  await restart(tab, url)
  await dropProfile(tab)
  await tab.evaluate(
    (attention) =>
      chrome.storage.local.set({
        attentionPrivateProfile: 'copying',
        attention: { ...attention, notes: 'First note' },
        quoteVisibility: { version: 1, hidden: ['facebook:1'] },
      }),
    original,
  )
  await tab.goto(url + 'newtab.html')
  await expect
    .poll(() => state(tab))
    .toMatchObject({
      notes: 'First note',
      goal: original.goal,
      hiddenQuotes: 1,
    })
  const workspace = () =>
    tab.evaluate(() => chrome.storage.local.get(['attentionPrivateProfile', 'attention', 'quoteVisibility']))
  expect(await workspace()).toEqual({ attentionPrivateProfile: true })
  const saved = await tab.evaluate(() =>
    chrome.runtime.sendMessage({
      kind: 'change',
      action: { type: 'notes', text: 'Private revision', previous: 'First note' },
    }),
  )
  expect(saved.ok).toBe(true)
  const signal = await tab.evaluate(() => chrome.storage.session.get('attention'))
  expect(signal.attention).toEqual({
    revision: saved.data.revision,
    prefs: { showPhoto: original.prefs.showPhoto },
    onlinePhotos: original.onlinePhotos,
  })

  // Power loss after the IDB commit can leave an older local copy. It must
  // never win over a newer record or resurrect deleted content.
  for (const marker of ['copying', true]) {
    await tab.goto(url + 'manifest.json')
    await restart(tab, url)
    await tab.evaluate(
      ({ marker, original }) =>
        chrome.storage.local.set({
          attentionPrivateProfile: marker,
          attention: { ...original, notes: 'Stale copy' },
          quoteVisibility: { version: 1, hidden: [] },
        }),
      { marker, original },
    )
    await tab.goto(url + 'newtab.html')
    await expect
      .poll(() => state(tab))
      .toMatchObject({
        notes: 'Private revision',
        goal: original.goal,
        hiddenQuotes: 1,
      })
    expect(await workspace()).toEqual({ attentionPrivateProfile: true })
  }

  // If the private record goes missing, reads must fail closed instead
  // of silently starting a new workspace or accepting stale data.
  await tab.goto(url + 'manifest.json')
  await restart(tab, url)
  await dropProfile(tab)
  await tab.evaluate((attention) => chrome.storage.local.set({ attention }), original)
  await tab.goto(url + 'newtab.html')
  await expect
    .poll(() => tab.evaluate(() => chrome.runtime.sendMessage({ kind: 'read' })))
    .toEqual({ ok: false, error: 'Unavailable' })
  await expect(tab.getByRole('heading', { name: 'Can’t open your workspace' })).toBeVisible()
  await tab.setViewportSize({ width: 320, height: 480 })
  await tab.emulateMedia({ colorScheme: 'dark' })
  await tab.getByRole('button', { name: 'Try again' }).press('Enter')
  await expect(tab.getByRole('status')).toContainText('Still unavailable')
  await expect(tab.getByRole('button', { name: 'Try again' })).toBeFocused()
  expect(await tab.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  await capture(tab, 'workspace-retry')
  expect(await workspace()).toMatchObject({ attention: { goal: original.goal } })
})
