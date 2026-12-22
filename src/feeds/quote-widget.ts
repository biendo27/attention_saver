import type { FeedView, SiteQuoteChoice } from '../core/contracts'
import { messages as m } from './labels'

function button(className: string) {
  const el = document.createElement('button')
  el.type = 'button'
  el.className = className
  return el
}

// Content scripts have a closed shadow root. Keep controls native and
// send only the action, never a caller-supplied site id or collection.
export function createQuoteWidget() {
  const element = document.createElement('div')
  element.className = 'widget'
  const more = button('more')
  more.textContent = '⋮'
  const header = document.createElement('div')
  const actions = document.createElement('div')
  header.className = 'toolbar'
  actions.className = 'quote-actions'
  const theme = button('mode')
  theme.setAttribute('role', 'switch')
  const close = button('collapse')
  const text = document.createElement('blockquote')
  text.dir = 'auto'
  text.setAttribute('aria-live', 'polite')
  const author = document.createElement('figcaption')
  author.dir = 'auto'
  const body = document.createElement('figure')
  body.append(text, author)
  const next = button('next')
  const future = document.createElement('label')
  const toggle = document.createElement('input')
  toggle.type = 'checkbox'
  const caption = document.createElement('span')
  future.append(toggle, caption)
  const settings = button('options')
  const error = document.createElement('p')
  error.setAttribute('role', 'alert')
  error.hidden = true
  header.append(theme, close)
  actions.append(next, future, settings)
  element.append(more, header, body, actions, error)
  let view: FeedView
  let busy = false
  let dark = false
  function expand(open: boolean) {
    more.hidden = open
    header.hidden = !open
    actions.hidden = !open
    error.hidden = true
    more.setAttribute('aria-expanded', String(open))
  }
  function controls() {
    const q = view.quote
    toggle.checked = !!q?.enabled
    next.disabled = !q?.hasNext
    element.setAttribute('aria-busy', String(busy))
    theme.setAttribute('aria-checked', String(dark))
    const icon = dark ? '☾' : '☀'
    if (theme.textContent !== icon) theme.textContent = icon
  }
  async function request(command: SiteQuoteChoice) {
    if (busy) {
      controls()
      return
    }
    busy = true
    error.hidden = true
    controls()
    try {
      await view.changeQuote(command)
    } catch {
      error.textContent = m.error[view.language]
      error.hidden = false
    } finally {
      busy = false
      controls()
    }
  }
  more.onclick = () => {
    expand(true)
    close.focus({ preventScroll: true })
  }
  function collapse() {
    expand(false)
    more.focus({ preventScroll: true })
  }
  close.onclick = collapse
  element.onkeydown = (e) => {
    if (e.key === 'Escape' && !header.hidden) {
      e.preventDefault()
      e.stopPropagation()
      collapse()
    }
  }
  toggle.onchange = () => void request(toggle.checked ? 'show' : 'hide')
  next.onclick = () => void request('next')
  theme.onclick = () => void request(dark ? 'light' : 'dark')
  settings.onclick = () => void request('settings')
  expand(false)
  return {
    element,
    render(value: FeedView, isDark: boolean) {
      const updateLabels = !view?.quote || view.language !== value.language
      view = value
      dark = isDark
      const { language: l, quote: q } = view
      element.hidden = !q
      if (!q) {
        text.textContent = author.textContent = ''
        expand(false)
        return
      }
      if (updateLabels) {
        theme.title = theme.ariaLabel = m.dark[l]
        more.title = more.ariaLabel = m.optionsQuote[l]
        close.textContent = m.closeTools[l]
        next.textContent = m.next[l] + ' ›'
        next.ariaLabel = m.next[l]
        settings.textContent = m.settings[l] + '…'
        settings.ariaLabel = m.settings[l]
        caption.textContent = m.future[l]
      }
      const line = '“' + q.text + '”'
      if (text.textContent !== line) text.textContent = line
      if (author.textContent !== q.author) author.textContent = q.author
      author.hidden = !q.author
      controls()
    },
  }
}
