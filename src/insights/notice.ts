import type { Notice } from './protocol'

export function showNotice(
  view: Notice,
  act: (action: 'dismiss' | 'evidence' | 'work' | 'review') => Promise<void>,
) {
  const vi = view.language === 'vi'
  const host = document.createElement('attention-insight')
  host.popover = 'manual'
  const message = document.createElement('section')
  message.setAttribute('role', 'group')
  message.ariaLabel = vi ? 'Nội dung lời nhắc' : 'Reminder text'
  const messageSize = new ResizeObserver(() => {
    message.tabIndex = message.scrollHeight > message.clientHeight ? 0 : -1
  })
  // A modal can open or be removed while the same notice is visible.
  // Reparent it without sending a second alert or taking keyboard focus.
  const layers = new MutationObserver((records) => {
    if (!host.isConnected && !host.parentElement) return remove()
    if (
      !host.isConnected ||
      records.some(
        (r) =>
          (r.target instanceof HTMLDialogElement && r.type === 'attributes') ||
          Array.from(r.addedNodes).some(
            (n) => n instanceof Element && n.matches('dialog:modal,attention-video-gate'),
          ),
      )
    )
      placeNotice(host)
  })
  const remove = () => {
    layers.disconnect()
    messageSize.disconnect()
    host.remove()
  }
  const root = host.attachShadow({ mode: 'closed' })
  const style = document.createElement('style')
  style.textContent = `
 :host{all:initial!important;position:fixed!important;inset:auto 16px 16px auto!important;z-index:2147483647!important;max-width:calc(100vw - 32px)!important}
 aside{width:368px;max-width:100%;max-height:min(85vh,520px);overflow:auto;box-sizing:border-box;
    border-radius:19px;background:#172e28;color:#fff;box-shadow:0 10px 50px #0006;
    font:500 14px/1.5 system-ui,sans-serif;padding:16px 18px 18px;overflow-wrap:anywhere;text-align:left;color-scheme:dark}
 aside:not([hidden]){display:flex;flex-direction:column}
 header,footer{display:flex;gap:8px;align-items:center;justify-content:space-between}
 header,p,footer,small{flex:none}
 section{overflow:auto;overscroll-behavior:contain;scrollbar-width:thin}
 section:has(> :not(:empty)){min-height:1.5em}
 section:has(> div:not(:empty)){min-height:3.5em}
 header{font-size:13px;color:#c1e1d7;margin:-8px -9px 4px 0}header span{flex:1}
 strong{font-size:21px;letter-spacing:-.45px;line-height:1.26;display:block;text-wrap:balance}
 :host(:not([data-native-player])) :is(strong,div,p){cursor:pointer}
 strong:empty{display:none}
 div{margin-top:8px;color:#ecf4f0;font-size:15px;line-height:1.45;text-wrap:pretty}
 div:empty{display:none}
 p{margin:10px 0 14px;font-variant-numeric:tabular-nums;color:#ffdb92;font-size:15px;font-weight:650}
 footer{align-items:stretch}
 @media (max-width:390px),(max-height:400px){
   aside{padding:12px 14px 14px;max-height:calc(100dvh - 32px)}
   header{margin-bottom:0;font-size:12px}
   strong{font-size:19px}
   div{margin-top:6px;font-size:14px;line-height:1.42}
   p{margin:8px 0 10px;font-size:14px}
 }
 @media (max-width:340px){
   :host{right:8px!important;max-width:calc(100vw - 16px)!important}
   aside{padding-inline:12px}
   strong{font-size:18px}
 }
 @media (max-height:250px){
   :host{bottom:8px!important}
   aside{max-height:calc(100dvh - 16px);padding-block:10px}
   p{margin-block:6px}
 }
 small,:host([data-native-player]) button,:host([data-native-player]) footer{display:none}
 :host([data-native-player]) small{display:block}
 button{border:0;color:inherit;background:transparent;padding:10px 8px;min-height:44px;cursor:pointer;font:600 13px/1.35 system-ui;border-radius:10px}
 header button{font-size:22px;padding:0;min-width:44px}button:hover{background:#ffffff18}
 footer button{flex:1;min-width:0;padding-inline:4px;text-wrap:balance}
 footer button:first-child{color:#14372b;background:#99e4c2}
 :is(section,button):focus-visible{outline:3px solid #ffcf65;outline-offset:2px}`
  const aside = document.createElement('aside')
  aside.lang = view.language
  aside.setAttribute('aria-label', 'Attention Insights')
  aside.setAttribute('role', 'region')
  const header = document.createElement('header')
  const label = document.createElement('span')
  label.textContent = 'Attention · ' + view.label
  function button(text: string, action: Parameters<typeof act>[0]) {
    const el = document.createElement('button')
    el.type = 'button'
    el.textContent = text
    const activate = async (event: MouseEvent) => {
      if (!event.isTrusted || el.disabled || host.hasAttribute('data-native-player')) return
      event.stopPropagation()
      if (action === 'dismiss') {
        // Hide immediately, but keep the document proof until the worker
        // verifies this banner if focus loss closed its original visit.
        el.disabled = true
        layers.disconnect()
        aside.hidden = true
        if (host.matches(':popover-open')) host.hidePopover()
        try {
          await act(action)
        } catch {
          // Dismissing the local banner also works while the worker is unavailable.
        } finally {
          remove()
        }
        return
      }
      el.disabled = true
      try {
        await act(action)
        remove()
      } catch {
        el.disabled = false
        el.textContent = vi ? 'Thử lại' : 'Retry'
      }
    }
    el.addEventListener('click', activate)
    if (action === 'work') {
      for (const part of [headline, detail, fact]) part.addEventListener('click', activate)
    }
    return el
  }
  const close = button('×', 'dismiss')
  close.ariaLabel = vi ? 'Đóng' : 'Dismiss'
  header.append(label, close)
  const headline = document.createElement('strong')
  headline.textContent = view.headline
  const detail = document.createElement('div')
  detail.textContent = view.detail ?? ''
  const fact = document.createElement('p')
  fact.setAttribute('role', 'status')
  fact.textContent = view.fact
  const footer = document.createElement('footer')
  footer.append(
    button(vi ? 'Quay lại làm việc' : 'Back to work', 'work'),
    view.review
      ? button(vi ? 'Ghi lý do' : 'Add reason', 'review')
      : button(vi ? 'Xem bằng chứng' : 'View evidence', 'evidence'),
  )
  const hint = document.createElement('small')
  hint.textContent = vi ? 'Thoát toàn màn hình để chọn hành động.' : 'Exit fullscreen for actions.'
  // In a short window only the message scrolls. Keep the measured time
  // and both actions together, including with wide system fonts.
  message.append(headline, detail)
  for (const part of [message, headline, detail]) messageSize.observe(part)
  aside.append(header, message, fact, footer, hint)
  root.append(style, aside)
  placeNotice(host)
  if (host.isConnected)
    layers.observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['open'] })
  return { host, remove }
}

// Top-layer popovers outside a modal are inert. A fullscreen native player
// cannot render children, so show a read-only notice above it and restore
// controls on fullscreen exit without pausing playback or taking focus.
export function placeNotice(host: HTMLElement) {
  const guard = (globalThis as typeof globalThis & { __attentionVideoDialog?: HTMLDialogElement })
    .__attentionVideoDialog
  const modal =
    guard?.isConnected && guard.matches(':modal')
      ? guard
      : Array.from(document.querySelectorAll('dialog:modal')).at(-1)
  const full = document.fullscreenElement
  function mount(parent: Element, readOnly: boolean) {
    host.toggleAttribute('data-native-player', readOnly)
    if (host.parentElement !== parent) parent.append(host)
    // A newly fullscreen player paints above an existing popover.
    if (readOnly && host.matches(':popover-open')) host.hidePopover()
    if (!host.matches(':popover-open')) host.showPopover()
  }
  try {
    const native = !!full?.matches('video,iframe,img,object,embed,canvas')
    mount(modal ?? (!native && full ? full : document.documentElement), native)
    // A fullscreen inner player is retargeted to its shadow host, which
    // might not render light DOM children. Do not inspect its private tree.
    if (full && !native && !modal && !host.getClientRects().length) mount(document.documentElement, true)
  } catch {
    host.remove()
  }
}

// Hit testing intentionally passes through the fullscreen notice. Ask
// Chrome for visibility evidence instead. Missing evidence is ambiguous.
export function nativeVisibility(node: HTMLElement): Promise<boolean | undefined> {
  if (!node.isConnected || !node.matches(':popover-open')) return Promise.resolve(false)
  return new Promise((resolve) => {
    function finish(visible?: boolean) {
      clearTimeout(timer)
      observer.disconnect()
      resolve(visible)
    }
    const options: IntersectionObserverInit & { trackVisibility: boolean; delay: number } = {
      trackVisibility: true,
      delay: 100,
    }
    const observer = new IntersectionObserver(([entry]) => {
      const seen = (entry as IntersectionObserverEntry & { isVisible?: boolean }).isVisible
      if (seen && entry.intersectionRatio >= 0.9) finish(true)
    }, options)
    const timer = window.setTimeout(() => finish(), 550)
    observer.observe(node)
  })
}
