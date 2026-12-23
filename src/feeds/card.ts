import type { FeedView, Labels } from '../core/contracts'
import { feedLandscape, watchPeriod } from './feed-landscape'
import { createQuoteWidget } from './quote-widget'
import css from './card.css?inline'

const copy = {
  empty: { en: 'Choose your priority for today', vi: 'Chọn việc quan trọng nhất hôm nay' },
  done: { en: 'Completed', vi: 'Đã hoàn thành' },
  back: { en: 'Back to work', vi: 'Quay lại làm việc' },
  open: { en: 'Open Attention', vi: 'Mở Attention' },
} satisfies Record<string, Labels>

function setText(element: HTMLElement, text: string) {
  if (element.textContent !== text) element.textContent = text
}

export function createCard() {
  const host = document.createElement('attention-feed')
  const root = host.attachShadow({ mode: 'closed' })
  const style = document.createElement('style')
  style.textContent = css
  const section = document.createElement('section')
  const goal = document.createElement('h2')
  const completion = document.createElement('bdi')
  const goalText = document.createElement('bdi')
  goalText.dir = 'auto'
  goal.append(completion, goalText)
  const back = document.createElement('button')
  const widget = createQuoteWidget(host, back)
  back.setAttribute('aria-live', 'polite')
  back.type = 'button'
  const footer = document.createElement('footer')
  back.className = 'primary'
  footer.append(back)
  section.append(goal, widget.element, footer, feedLandscape())
  root.append(style, section)

  const dark = window.matchMedia?.('(prefers-color-scheme: dark)')
  function theme() {
    const preference = view.preferences.theme
    section.className = preference === 'system' ? (dark?.matches ? 'dark' : 'light') : preference
    widget.render(view, section.className === 'dark')
  }
  let view: FeedView
  let stopPeriod: (() => void) | undefined
  back.onclick = () => view.returnToWork()

  return {
    host,
    mount(anchor: Element) {
      stopPeriod ??= watchPeriod(section)
      anchor.before(host)
    },
    remove() {
      stopPeriod?.()
      stopPeriod = undefined
      widget.reset()
      host.remove()
    },
    dispose() {
      widget.dispose()
      dark?.removeEventListener('change', theme)
      this.remove()
    },
    render(next: FeedView) {
      view = next
      const { language: l, preferences, goal: priority } = view
      section.lang = l
      if (preferences.theme === 'system') dark?.addEventListener('change', theme)
      else dark?.removeEventListener('change', theme)
      theme()
      const heading = priority?.text || copy.empty[l]
      setText(completion, priority?.done ? copy.done[l] + ' · ' : '')
      setText(goalText, heading)
      goal.classList.toggle('long', heading.length > 64)
      setText(back, view.retryLabel ?? (priority && !priority.done ? copy.back : copy.open)[l])
    },
  }
}
