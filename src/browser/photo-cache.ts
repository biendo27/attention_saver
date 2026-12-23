import { periods, type Period } from '../core/photo-period'

export const photoRoot = 'https://biendo27.github.io/attention_saver/photos/'
export const photoCache = 'attention-photos-v1'
export const week = 7

export type OnlinePhoto = { id: number; credit: string; caption: { en: string; vi: string } }
export type PhotoCatalog = Record<Period, OnlinePhoto[]>

export function catalog(value: unknown): PhotoCatalog {
  const ids = new Set<number>()
  const data = value as PhotoCatalog
  const valid = (text: unknown) => typeof text === 'string' && text.trim().length > 0 && text.length <= 100
  for (const period of periods) {
    const rows = data?.[period]
    if (!Array.isArray(rows) || rows.length < week || rows.length > 366) throw Error('Invalid collection')
    for (const photo of rows) {
      if (
        !Number.isSafeInteger(photo?.id) ||
        photo.id < 1 ||
        ids.has(photo.id) ||
        !valid(photo.credit) ||
        !valid(photo.caption?.en) ||
        !valid(photo.caption?.vi)
      )
        throw Error('Invalid photo')
      ids.add(photo.id)
    }
  }
  return data
}

// Reuse exactly 28 cache keys. A failed refresh leaves the last good image in its slot.
export function slotKey(day: number, period: Period) {
  return photoRoot + 'slots/' + period + '/' + (day % week)
}

export async function cachedPhoto(day: number, period: Period) {
  const response = await caches.match(slotKey(day, period), { cacheName: photoCache })
  if (!response) return
  const { id, caption, credit }: OnlinePhoto = JSON.parse(
    decodeURIComponent(response.headers.get('x-photo')!),
  )
  const url = URL.createObjectURL(await response.blob())
  return {
    url,
    credit,
    caption,
    source: 'https://commons.wikimedia.org/?curid=' + id,
    tone: 'daylight' as const,
  }
}
