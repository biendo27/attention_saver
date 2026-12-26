import type { AppState } from '../core/contracts'

type Values = { attention?: AppState; quoteVisibility?: unknown }
type Storage = { read(): Promise<Values>; write(patch: Values): Promise<void> }
const keys: (keyof Values)[] = ['attention', 'quoteVisibility']
const marker = 'attentionPrivateProfile'
let cached: { area: chrome.storage.StorageArea; ready: Promise<Storage> } | undefined

// Chrome 120 can restrict session storage but not local storage. Use a
// separate extension-origin database on those profiles, including after
// a browser upgrade. Never place personal records in a content script.
async function prepare(area: chrome.storage.StorageArea): Promise<Storage> {
  const trusted = typeof area.setAccessLevel === 'function'
  if (trusted) await area.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' })
  const phase = (await area.get(marker))[marker]
  if (trusted && !phase) return { read: () => area.get(keys), write: (patch) => area.set(patch) }

  // A browser upgrade between the copy and cleanup must finish the same
  // migration, even when local storage can now be restricted.
  if (!phase) await area.set({ [marker]: 'copying' })
  const migrated = phase && phase !== 'copying'
  const db = await openProfile()
  try {
    const old = await area.get(keys)
    const stored = await snapshot(db)
    // The database commit is authoritative even if Chrome stopped the
    // worker before publishing the marker or clearing the old copy.
    if (!stored) {
      if (migrated) throw Error('Missing private profile')
      await snapshot(db, old, true)
    }
    if (!migrated) await area.set({ [marker]: true })
    if (Object.keys(old).length) await area.remove(keys)
    return {
      async read() {
        const value = await snapshot(db)
        if (!value) throw Error('Missing private profile')
        return value
      },
      async write(patch) {
        await snapshot(db, patch)
        // Only trusted extension views need a change signal. The durable
        // record stays in IndexedDB, outside the small session quota.
        const state = patch.attention
        const signal = {
          ...(state && {
            attention: {
              revision: state.revision,
              prefs: { showPhoto: state.prefs.showPhoto },
              onlinePhotos: state.onlinePhotos,
            },
          }),
          ...('quoteVisibility' in patch && { quoteVisibility: crypto.randomUUID() }),
        }
        try {
          await chrome.storage.session.set(signal)
        } catch {
          // Session quota can be exhausted. Invalidate views without copying
          // personal fields to local storage or rejecting a committed edit.
          await area.set({ [marker]: crypto.randomUUID() }).catch(() => {
            console.warn('Saved changes. Other views will refresh when focused.')
          })
        }
      },
    }
  } catch (error) {
    db.close()
    throw error
  }
}

function openProfile() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('attention-profile', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('state')
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const db = request.result
      db.onversionchange = () => {
        db.close()
        cached = undefined
      }
      db.onclose = () => {
        cached = undefined
      }
      resolve(db)
    }
  })
}

function snapshot(db: IDBDatabase, patch?: Values, initialize = false) {
  return new Promise<Values | undefined>((resolve, reject) => {
    // Flush the initial copy before removing its original from local storage.
    const tx = db.transaction('state', patch ? 'readwrite' : 'readonly', {
      durability: initialize ? 'strict' : 'default',
    })
    const store = tx.objectStore('state')
    const request = store.get('profile')
    tx.onabort = () => reject(tx.error ?? Error('Private profile unavailable'))
    tx.oncomplete = () => resolve(request.result)
    if (patch) {
      request.onsuccess = () => {
        if (!request.result && !initialize) return tx.abort()
        if (request.result && initialize) return
        store.put({ ...request.result, ...patch }, 'profile')
      }
    }
  })
}

function storage() {
  const area = chrome.storage.local
  if (cached?.area === area) return cached.ready
  const ready = prepare(area)
  cached = { area, ready }
  ready.catch(() => {
    if (cached?.ready === ready) cached = undefined
  })
  return ready
}

export async function readProfile() {
  return (await storage()).read()
}

export async function writeProfile(patch: Values) {
  await (await storage()).write(patch)
}
