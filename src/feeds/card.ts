import type { FeedView, Labels } from '../core/contracts'
import { landscape } from '../ui/landscape'
import css from './card.css?inline'

const copy = {
  goal: { en: 'The One Thing', vi: 'Việc quan trọng nhất' },
  empty: { en: 'Choose your priority for today', vi: 'Chọn việc quan trọng nhất hôm nay' },
  done: { en: 'Completed', vi: 'Đã hoàn thành' },
  back: { en: 'Back to work', vi: 'Quay lại làm việc' },
  open: { en: 'Open Attention', vi: 'Mở Attention' },
  hold: { en: 'Hold to snooze · 5 min', vi: 'Nhấn giữ để tạm dừng · 5 phút' },
} satisfies Record<string, Labels>

export function createCard() {
  const host = document.createElement('attention-feed')
  const root = host.attachShadow({ mode: 'closed' })
  const style = document.createElement('style')
  style.textContent = css
  const section = document.createElement('section')
  const title = document.createElement('small')
  const goal = document.createElement('h2')
  const quote = document.createElement('p')
  const back = document.createElement('button')
  back.setAttribute('aria-live', 'polite')
  const hold = document.createElement('button')
  back.type = hold.type = 'button'
  const footer = document.createElement('footer')
  title.className = 'mark'
  back.className = 'primary'
  goal.dir = quote.dir = 'auto'
  hold.className = 'hold'
  footer.append(back, hold)
  section.append(landscape(), title, goal, quote, footer)
  root.append(style, section)

  const dark = window.matchMedia?.('(prefers-color-scheme: dark)')
  function theme() {
    const preference = view.preferences.theme
    section.className = preference === 'system' ? (dark?.matches ? 'dark' : 'light') : preference
  }
  let view: FeedView
  let timer = 0
  function cancel() {
    window.clearTimeout(timer)
    timer = 0
    hold.classList.remove('holding')
    window.removeEventListener('blur', cancel)
  }
  function begin() {
    if (timer) return
    hold.classList.add('holding')
    window.addEventListener('blur', cancel)
    timer = window.setTimeout(() => {
      cancel()
      if (host.isConnected) view.snooze(5)
    }, 1200)
  }
  hold.onpointerdown = (e) => {
    if (e.isPrimary && e.button === 0) begin()
  }
  hold.onkeydown = (e) => {
    if (!e.repeat && (e.key === ' ' || e.key === 'Enter')) {
      e.preventDefault()
      begin()
    }
  }
  hold.onpointerup = hold.onpointerleave = hold.onpointercancel = hold.onkeyup = hold.onblur = cancel
  back.onclick = () => view.returnToWork()

  return {
    host,
    remove() {
      cancel()
      host.remove()
    },
    dispose() {
      dark?.removeEventListener('change', theme)
      this.remove()
    },
    render(next: FeedView) {
      view = next
      const { language: l, preferences, goal: priority, quote: q } = view
      section.lang = l
      if (preferences.theme === 'system') dark?.addEventListener('change', theme)
      else dark?.removeEventListener('change', theme)
      theme()
      title.hidden = !priority
      title.textContent = (priority?.done ? copy.done : copy.goal)[l]
      goal.textContent = priority?.text || copy.empty[l]
      goal.classList.toggle('long', goal.textContent.length > 64)
      quote.hidden = !q
      quote.textContent = q ? '“' + q.text + '”' + (q.author ? ' — ' + q.author : '') : ''
      back.textContent = view.retryLabel ?? (priority && !priority.done ? copy.back : copy.open)[l]
      hold.textContent = copy.hold[l]
    },
  }
}
