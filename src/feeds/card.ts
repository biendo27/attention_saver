import type { FeedView, Labels } from '../core/contracts'
import { landscape } from '../ui/landscape'
import { brandLabel } from '../ui/brand'
import { createQuoteWidget } from './quote-widget'
import css from './card.css?inline'

const copy = {
  goal: { en: 'The One Thing', vi: 'Việc quan trọng nhất' },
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
  const title = document.createElement('small')
  const goal = document.createElement('h2')
  const back = document.createElement('button')
  const widget = createQuoteWidget(host, back)
  back.setAttribute('aria-live', 'polite')
  back.type = 'button'
  const footer = document.createElement('footer')
  const label = brandLabel(title)
  back.className = 'primary'
  goal.dir = 'auto'
  footer.append(back)
  section.append(title, goal, widget.element, footer, landscape())
  root.append(style, section)

  const dark = window.matchMedia?.('(prefers-color-scheme: dark)')
  function theme() {
    const preference = view.preferences.theme
    section.className = preference === 'system' ? (dark?.matches ? 'dark' : 'light') : preference
    widget.render(view, section.className === 'dark')
  }
  let view: FeedView
  back.onclick = () => view.returnToWork()

  return {
    host,
    remove() {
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
      title.hidden = !priority
      setText(label, (priority?.done ? copy.done : copy.goal)[l])
      const heading = priority?.text || copy.empty[l]
      setText(goal, heading)
      goal.classList.toggle('long', heading.length > 64)
      setText(back, view.retryLabel ?? (priority && !priority.done ? copy.back : copy.open)[l])
    },
  }
}
