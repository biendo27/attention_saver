import { getTimes } from 'suncalc'
import type { Preferences, SiteTheme } from './contracts'

type ThemePlan = { theme: SiteTheme; next?: number; event?: 'sunrise' | 'sunset' }
const day = 86_400_000

// A UTC calendar day can contain two sunsets. Use the city's solar day instead.
export function themeAt({ theme, city }: Pick<Preferences, 'theme' | 'city'>, now: number): ThemePlan {
  if (theme !== 'sun') return { theme }
  if (!city) return { theme: 'system' }

  const times = (at: number) => getTimes(new Date(at), city.latitude, city.longitude)
  const today = times(now)
  const upcoming = ({ sunrise, sunset }: ReturnType<typeof times>): ThemePlan | undefined => {
    if (sunrise && sunrise.getTime() > now)
      return { theme: 'dark', next: sunrise.getTime(), event: 'sunrise' }
    if (sunset && sunset.getTime() > now) return { theme: 'light', next: sunset.getTime(), event: 'sunset' }
  }
  const next = upcoming(today)
  if (next) return next

  // Anchor on solar noon because solar days are not exactly 24 hours long.
  const tomorrow = times(today.solarNoon.getTime() + day)
  return (
    upcoming(tomorrow) ?? {
      theme: tomorrow.alwaysUp ? 'light' : 'dark',
      next: (Math.floor(now / day) + 1) * day,
    }
  )
}
