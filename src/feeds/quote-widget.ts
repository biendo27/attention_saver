import type { FeedView, SiteQuoteChoice } from '../core/contracts'
import { messages as m } from './labels'

function button(className: string) {
  const el = document.createElement('button')
  el.type = 'button'
  el.className = className
  return el
}

function icon(d: string) {
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('aria-hidden', 'true')
  const path = document.createElementNS(ns, 'path')
  path.setAttribute('d', d)
  svg.append(path)
  return svg
}

function isTyping(event: KeyboardEvent) {
  return event
    .composedPath()
    .some(
      (el) =>
        el instanceof HTMLElement &&
        (el.isContentEditable ||
          el.matches('input,textarea,select,[role="textbox"],[role="searchbox"],[role="combobox"]')),
    )
}

// Controls stay in the closed shadow tree. Only a small action name crosses
// the extension boundary, never a caller-supplied site id or collection.
export function createQuoteWidget(host: HTMLElement, back: HTMLButtonElement) {
  const element = document.createElement('div')
  element.className = 'widget'
  const text = document.createElement('blockquote')
  text.dir = 'auto'
  text.setAttribute('aria-live', 'polite')
  const author = document.createElement('figcaption')
  author.dir = 'auto'
  const body = document.createElement('figure')
  body.setAttribute('aria-keyshortcuts', 'Alt+Q')
  body.append(text, author)

  const panel = document.createElement('div')
  panel.className = 'quote-tools'
  panel.setAttribute('role', 'group')
  panel.hidden = true
  const header = document.createElement('header')
  const title = document.createElement('strong')
  const close = button('done')
  const esc = document.createElement('kbd')
  esc.textContent = 'Esc'
  esc.setAttribute('aria-hidden', 'true')
  header.append(title, close)
  const actions = document.createElement('div')
  actions.className = 'quote-actions'
  const next = button('next')
  const hide = button('hide')
  const theme = button('mode')
  theme.setAttribute('role', 'switch')
  const settings = button('options')
  const error = document.createElement('p')
  error.setAttribute('role', 'alert')
  error.hidden = true
  actions.append(next, hide, theme, settings)
  panel.append(header, actions, error)
  element.append(body, panel)
  let view: FeedView
  let busy = false
  let dark = false
  let previous: HTMLElement | null = null

  function collapse(restore = true) {
    if (panel.hidden) return
    panel.hidden = true
    error.hidden = true
    if (restore) (previous?.isConnected ? previous : back).focus({ preventScroll: true })
    previous = null
  }
  function expand() {
    const active = document.activeElement
    previous = active instanceof HTMLElement && active !== document.body && active !== host ? active : null
    panel.hidden = false
    const first = next.disabled ? hide : next
    first.focus({ preventScroll: true })
    panel.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }
  function shortcut(event: KeyboardEvent) {
    if (panel.hidden && !(event.altKey && event.code === 'KeyQ')) return
    if (!element.isConnected || element.hidden || event.defaultPrevented || event.isComposing) return
    const toggle =
      event.altKey && event.code === 'KeyQ' && !event.ctrlKey && !event.metaKey && !event.shiftKey
    if (!toggle && (event.key !== 'Escape' || panel.hidden)) return
    if (isTyping(event) || document.querySelector('dialog:modal')) return
    event.preventDefault()
    event.stopPropagation()
    if (event.repeat) return
    if (panel.hidden) expand()
    else collapse()
  }
  function outside(event: Event) {
    if (!panel.hidden && !event.composedPath().includes(host)) collapse(false)
  }
  const controller = new AbortController()
  const options = { capture: true, signal: controller.signal }
  window.addEventListener('keydown', shortcut, options)
  window.addEventListener('pointerdown', outside, options)
  window.addEventListener('focusin', outside, options)
  close.onclick = () => collapse()

  function controls() {
    const q = view.quote
    next.disabled = !q?.hasNext
    const hidden = !q?.enabled
    const label = (hidden ? m.restoreLine : m.hideLine)[view.language]
    if (hide.textContent !== label) {
      const path = hidden
        ? 'M3 11a9 9 0 1 1 2 7M3 4v7h7'
        : 'M3 3l18 18M10 5.3C16 4 20 9 22 12a19 19 0 0 1-3 4M6 6.5Q3 9 2 12q6 10 15 5.5M10 10a3 3 0 0 0 4 4'
      hide.replaceChildren(label, icon(path))
    }
    element.setAttribute('aria-busy', String(busy))
    theme.setAttribute('aria-checked', String(dark))
  }
  async function request(command: SiteQuoteChoice) {
    if (busy) return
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
  hide.onclick = () => void request(view.quote?.enabled ? 'hide' : 'show')
  next.onclick = () => void request('next')
  theme.onclick = () => void request(dark ? 'light' : 'dark')
  settings.onclick = () => void request('settings')
  return {
    element,
    reset: () => collapse(false),
    dispose: () => controller.abort(),
    render(value: FeedView, isDark: boolean) {
      const updateLabels = !view?.quote || view.language !== value.language
      view = value
      dark = isDark
      const { language: l, quote: q } = view
      element.hidden = !q
      if (!q) {
        text.textContent = author.textContent = ''
        collapse(false)
        return
      }
      if (updateLabels) {
        title.textContent = m.optionsQuote[l]
        panel.ariaLabel = m.optionsQuote[l]
        body.title = m.optionsQuote[l] + ' (Alt + Q)'
        close.replaceChildren(m.done[l], esc)
        next.replaceChildren(m.next[l], icon('M4 12h15M13 6l6 6-6 6'))
        theme.textContent = m.darkMode[l]
        settings.replaceChildren(m.manage[l], icon('M6 18 18 6M7 6h11v11'))
      }
      const line = '“' + q.text + '”'
      if (text.textContent !== line) text.textContent = line
      if (author.textContent !== q.author) author.textContent = q.author
      author.hidden = !q.author
      controls()
    },
  }
}
