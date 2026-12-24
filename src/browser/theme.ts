import { useLayoutEffect } from 'react'
import type { Preferences } from '../core/contracts'
import { themeAt } from '../core/theme'

export function useTheme(prefs?: Pick<Preferences, 'theme' | 'city'>) {
  const theme = prefs?.theme ?? 'system'
  const city = prefs?.city ?? null
  useLayoutEffect(() => {
    const system = window.matchMedia?.('(prefers-color-scheme: dark)')
    let timer = 0
    function update() {
      window.clearTimeout(timer)
      const now = Date.now()
      const plan = themeAt({ theme, city }, now)
      document.documentElement.dataset.theme =
        plan.theme === 'system' ? (system?.matches ? 'dark' : 'light') : plan.theme
      if (plan.next) timer = window.setTimeout(update, Math.max(1, plan.next - now))
    }
    update()
    system?.addEventListener('change', update)
    window.addEventListener('pageshow', update)
    window.addEventListener('focus', update)
    document.addEventListener('visibilitychange', update)
    return () => {
      window.clearTimeout(timer)
      system?.removeEventListener('change', update)
      window.removeEventListener('pageshow', update)
      window.removeEventListener('focus', update)
      document.removeEventListener('visibilitychange', update)
    }
  }, [theme, city])
}
