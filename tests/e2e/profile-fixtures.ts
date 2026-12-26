import type { Page } from '@playwright/test'
import type { AppState } from '../../src/core/contracts'

// Seed the backing store in a disposable profile without dispatching a UI
// action. Tests of missed alarms and stale reads need that distinction.
export function seedProfile(tab: Page, attention: AppState) {
  return tab.evaluate(async (state) => {
    if (!(await chrome.storage.local.get('attentionPrivateProfile')).attentionPrivateProfile) {
      await chrome.storage.local.set({ attention: state })
      return
    }
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open('attention-profile')
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction('state', 'readwrite')
        tx.oncomplete = () => resolve()
        tx.onabort = () => reject(tx.error)
        const store = tx.objectStore('state')
        const req = store.get('profile')
        req.onsuccess = () => store.put({ ...req.result, attention: state }, 'profile')
      })
      await chrome.storage.session.set({ attention: { revision: state.revision } })
    } finally {
      db.close()
    }
  }, attention)
}
