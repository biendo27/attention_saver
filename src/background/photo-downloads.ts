import { readProfile } from './app-storage'
import { catalog, photoCache, photoRoot, slotKey, week, type OnlinePhoto } from '../browser/photo-cache'
import { periods, photoSlot, nextPhotoRefresh } from '../core/photo-period'
import type { AppState } from '../core/contracts'

const alarm = 'attention-photos'
const hour = 3600000

// Accept only bounded data from a fixed path. The manifest cannot supply a URL.
async function download(file: string, limit: number, signal: AbortSignal) {
  const response = await fetch(photoRoot + file, {
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    redirect: 'error',
    cache: 'no-store',
    signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]),
  })
  if (!response.ok || !response.body || Number(response.headers.get('content-length')) > limit)
    throw Error('Photo download failed')
  const reader = response.body.getReader()
  const chunks: BlobPart[] = []
  let bytes = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    bytes += value.byteLength
    if (bytes > limit) {
      await reader.cancel()
      throw Error('Photo exceeds limit')
    }
    chunks.push(value)
  }
  return new Blob(chunks)
}

async function storePhoto(cache: Cache, key: string, day: number, photo: OnlinePhoto, signal: AbortSignal) {
  const file = await download(photo.id + '.webp', 850000, signal)
  const signature = await file.slice(0, 12).text()
  if (!signature.startsWith('RIFF') || !signature.endsWith('WEBP')) throw Error('Expected WebP')
  const bitmap = await createImageBitmap(file)
  const valid = bitmap.width >= 1280 && bitmap.width <= 3840 && bitmap.height >= 720 && bitmap.height <= 2160
  bitmap.close()
  if (!valid) throw Error('Unexpected photo size')
  signal.throwIfAborted()
  await cache.put(
    key,
    new Response(file, {
      headers: {
        'Content-Type': 'image/webp',
        'x-day': String(day),
        'x-photo': encodeURIComponent(JSON.stringify(photo)),
      },
    }),
  )
}

export async function fillWeek(now: Date, signal: AbortSignal) {
  const { day, period } = photoSlot(now)
  const manifest = await download('index.json', 256000, signal)
  const index = catalog(JSON.parse(await manifest.text()))
  signal.throwIfAborted()
  const cache = await caches.open(photoCache)
  const first = periods.indexOf(period)
  let failures = 0
  // Start with the visible scene. On restart, reuse completed slots.
  for (let i = 0; i < week * periods.length; i++) {
    signal.throwIfAborted()
    const slot = periods[(first + i) % periods.length]
    const date = day + Math.floor(i / periods.length)
    const key = slotKey(date, slot)
    if ((await cache.match(key))?.headers.get('x-day') === String(date)) continue
    const photos = index[slot]
    try {
      await storePhoto(cache, key, date, photos[date % photos.length], signal)
    } catch (error) {
      // A single broken file must not block every later period.
      if (signal.aborted || ++failures >= 2) throw error
      continue
    }
    if (!signal.aborted) await chrome.storage.local.set({ photoReady: { key, day: date } })
  }
  if (failures) throw Error('Photo collection incomplete')
}

function enabled(value: unknown) {
  const state = value as Partial<AppState> | undefined
  return state?.prefs?.showPhoto === true && state.onlinePhotos === true
}

export function installPhotoDownloads() {
  let active: AbortController | undefined
  let generation = 0
  async function sync(force = false) {
    const request = ++generation
    const [{ attention }, { photoCheck }] = await Promise.all([
      readProfile(),
      chrome.storage.local.get('photoCheck'),
    ])
    if (request !== generation) return
    if (!enabled(attention)) {
      active?.abort()
      active = undefined
      await Promise.all([
        chrome.alarms.clear(alarm),
        caches.delete(photoCache),
        chrome.storage.local.remove(['photoReady', 'photoCheck']),
      ])
      return
    }
    if (active) return
    if (
      !force &&
      typeof photoCheck === 'number' &&
      photoCheck > Date.now() &&
      photoCheck <= Date.now() + 25 * hour
    ) {
      await chrome.alarms.create(alarm, { when: photoCheck })
      return
    }
    const controller = new AbortController()
    active = controller
    const now = new Date()
    try {
      // If Chrome suspends the worker mid-batch, resume at the next alarm.
      const retry = Date.now() + hour
      await chrome.alarms.create(alarm, { when: retry })
      await chrome.storage.local.set({ photoCheck: retry })
      controller.signal.throwIfAborted()
      await fillWeek(now, controller.signal)
      if (controller.signal.aborted) return
      const when = nextPhotoRefresh(now)
      await chrome.storage.local.set({ photoCheck: when })
      if (!controller.signal.aborted) await chrome.alarms.create(alarm, { when })
    } catch {
      if (!controller.signal.aborted)
        console.warn('Photo refresh failed. Keeping cached images until the hourly retry.')
    } finally {
      if (active === controller) active = undefined
    }
  }
  function refresh(force = false) {
    void sync(force).catch(() => console.warn('Photo settings unavailable. Keeping cached images.'))
  }
  chrome.alarms.onAlarm.addListener(({ name }) => {
    if (name === alarm) refresh(true)
  })
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.attentionPrivateProfile) return refresh()
    if ((area !== 'local' && area !== 'session') || !changes.attention) return
    const { oldValue, newValue } = changes.attention
    if (enabled(oldValue) !== enabled(newValue)) refresh(true)
  })
  refresh()
}
