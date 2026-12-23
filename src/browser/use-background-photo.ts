import { useEffect, useRef, useState } from 'react'
import type { AppState, DashboardProps } from '../core/contracts'
import { photoSlot } from '../core/photo-period'
import { photoForDay, photoForPeriod } from './photos'
import { cachedPhoto, slotKey } from './photo-cache'

type Photo = DashboardProps['photo']

export function useBackgroundPhoto(state: AppState | null): Photo {
  const enabled = !!(state?.prefs.showPhoto && state.onlinePhotos)
  const focus = state?.timer?.phase === 'focus' ? state.timer : null
  const [slot, setSlot] = useState(() => photoSlot(new Date()))
  const [current, setCurrent] = useState<{ key: string; photo: Photo } | null>(null)
  const heldAt = focus?.photoAt ?? focus?.startedAt
  const { day, period } = heldAt != null ? photoSlot(new Date(heldAt)) : slot
  const previous = useRef<string | null>(null)
  const focused = !!focus
  useEffect(() => {
    if (current) return () => URL.revokeObjectURL(current.photo.url)
  }, [current])
  const key = slotKey(day, period)
  useEffect(() => {
    if (!enabled || focused) return
    let timer = 0
    function update() {
      window.clearTimeout(timer)
      const now = new Date()
      const next = photoSlot(now)
      setSlot(next)
      timer = window.setTimeout(update, next.end - now.getTime())
    }
    update()
    document.addEventListener('visibilitychange', update)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', update)
    }
  }, [enabled, focused])
  useEffect(() => {
    if (!enabled) {
      previous.current = null
      setCurrent(null)
      return
    }
    // Keep the displayed scene when focus starts. A newly opened tab still reads its held slot.
    if (focused && previous.current === key) return
    previous.current = key
    let generation = 0
    async function read() {
      const request = ++generation
      const photo = await cachedPhoto(day, period).catch(() => undefined)
      if (!photo) return
      if (request !== generation) {
        URL.revokeObjectURL(photo.url)
        return
      }
      setCurrent({ key, photo })
    }
    function ready(changes: Record<string, chrome.storage.StorageChange>, area: string) {
      if (area === 'local' && (changes.photoReady?.newValue as { key?: string } | undefined)?.key === key)
        void read()
    }
    if (!focused) chrome.storage.onChanged.addListener(ready)
    void read()
    return () => {
      generation++
      chrome.storage.onChanged.removeListener(ready)
    }
  }, [enabled, key, day, period, focused])
  if (!enabled) return photoForDay(state?.day ?? '2000-01-01')
  return current?.key === key ? current.photo : photoForPeriod(day, period)
}
