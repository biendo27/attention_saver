import type { Labels, VideoView } from '../core/contracts'
import { landscape } from '../ui/landscape'
import { brandLabel } from '../ui/brand'
import style from './cover.css?inline'

const warning = {
  title: { vi: 'Tỉnh con mẹ mày lại!', en: 'Wake the fuck up!' },
  active: {
    vi: 'Mày có 3 phút đứng chờ xem rác mà đéo có 3 phút bắt tay vào việc này à?',
    en: 'You can wait 3 minutes for this shit but can’t give this task 3 fucking minutes?',
  },
  empty: {
    vi: 'Việc hôm nay còn đéo chọn nổi mà mày đã sẵn sàng chờ 3 phút để xem rác à?',
    en: 'You’ve got 3 minutes for this crap but haven’t picked one damn thing to do today?',
  },
  done: {
    vi: 'Xong một việc là mày đem cả buổi còn lại cúng mẹ cho thuật toán à?',
    en: 'One task done. Now you’re handing the rest of your day to a fucking algorithm?',
  },
} satisfies Record<string, Labels>

// Fast player swaps need no overlay. On a slow network explain the pause
// without taking focus, obscuring the whole viewer or intercepting Back.
export function verificationStatus() {
  const status = document.createElement('attention-video-status')
  status.setAttribute('role', 'status')
  let delay = 0
  return (pending: boolean, language?: VideoView['language']) => {
    if (!pending) {
      if (delay) clearTimeout(delay)
      delay = 0
      if (status.isConnected) status.remove()
      return
    }
    if (language && status.lang !== language) {
      status.lang = language
      status.textContent = language === 'vi' ? 'Đang xác minh video…' : 'Checking video…'
    }
    if (delay || status.isConnected) return
    delay = window.setTimeout(() => {
      delay = 0
      document.documentElement?.append(status)
    }, 750)
  }
}

export function createCover(full: boolean, leave: () => void, choose: () => void) {
  const host = document.createElement('attention-video-gate')
  host.style.cssText = full ? 'position:fixed;inset:0;z-index:2147483647' : 'position:absolute;z-index:10'
  // The isolated tracking script can mount an alert inside this modal.
  // The closed shadow tree and its contents stay inaccessible to the site.
  const isolated = globalThis as typeof globalThis & { __attentionVideoDialog?: HTMLDialogElement }
  const root = host.attachShadow({ mode: 'closed' })
  const sheet = document.createElement('style')
  sheet.textContent = style
  const section = document.createElement('section')
  // Keep Tab away from controls behind the full-page screen. Inline videos
  // leave the surrounding post, Messenger and navigation fully interactive.
  const modal =
    full && typeof HTMLDialogElement.prototype.showModal === 'function'
      ? document.createElement('dialog')
      : null
  // Older Chrome can close the tab if the site removes a shadow host
  // containing a native modal. Keep the modal outside on those versions.
  // The goal, prompt and controls still live in the closed shadow root.
  const shell = modal && !('closedBy' in HTMLDialogElement.prototype) ? modal : null
  section.setAttribute('aria-labelledby', 'title')
  const article = document.createElement('article')
  const title = document.createElement('strong')
  title.id = 'title'
  const label = brandLabel(title)
  const prompt = document.createElement('p')
  const goal = document.createElement('h2')
  goal.dir = 'auto'
  const footer = document.createElement('footer')
  const back = document.createElement('button')
  back.setAttribute('aria-live', 'polite')
  const watch = document.createElement('button')
  back.type = watch.type = 'button'
  back.className = 'primary'
  watch.className = 'watch'
  footer.append(back, watch)
  article.append(title, prompt, goal, footer)
  section.append(landscape(), article)
  if (modal) {
    if (shell) {
      shell.setAttribute('aria-label', 'Attention')
      shell.style.cssText =
        'all:initial!important;position:fixed!important;inset:0!important;width:100%!important;height:100%!important'
    } else modal.setAttribute('aria-labelledby', 'title')
    modal.setAttribute('closedby', 'none')
    modal.addEventListener('cancel', (event) => event.preventDefault())
    // Keep the site's bubbling player shortcuts from acting on dialog keys.
    // Native button activation, Tab and browser shortcuts still work.
    for (const event of ['keydown', 'keypress', 'keyup']) {
      root.addEventListener(event, (key) => key.stopPropagation())
    }
    section.tabIndex = -1
    section.autofocus = true
    modal.append(shell ? host : section)
  }
  root.append(sheet, shell ? section : (modal ?? section))

  function showFull() {
    if (shell && !shell.isConnected) document.documentElement.append(shell)
    if (!host.isConnected) (shell ?? document.documentElement).append(host)
    if (modal && !modal.matches(':modal')) {
      if (modal.open) modal.close()
      modal.showModal()
      isolated.__attentionVideoDialog = modal
    }
  }
  function remove() {
    if (isolated.__attentionVideoDialog === modal) delete isolated.__attentionVideoDialog
    if (modal?.open) modal.close()
    shell?.remove()
    host.remove()
  }
  root.addEventListener('click', (e) => {
    e.stopPropagation()
    e.preventDefault()
    if (!e.isTrusted) return
    if (e.target === back) leave()
    else if (e.target === watch) choose()
  })
  const dark = window.matchMedia?.('(prefers-color-scheme: dark)')
  let theme: VideoView['theme']
  function applyTheme() {
    host.toggleAttribute('data-attention-dark', theme === 'dark' || (theme === 'system' && !!dark?.matches))
  }
  function update({ language, goal: task, retryLabel, theme: preference = 'system' }: VideoView) {
    theme = preference
    applyTheme()
    const vi = language === 'vi'
    section.lang = language
    label.textContent = warning.title[language]
    prompt.textContent = warning[!task ? 'empty' : task.done ? 'done' : 'active'][language]
    goal.textContent = !task
      ? vi
        ? 'Chọn mục tiêu hôm nay'
        : 'Choose today’s goal'
      : (task.done ? '✓ ' : '') + task.text
    goal.classList.toggle('long', goal.textContent.length > 55)
    goal.classList.toggle('very-long', goal.textContent.length > 115)
    back.textContent = retryLabel ?? (vi ? 'Quay lại làm việc' : 'Get back to work')
  }
  function timer(ms: number, selected: boolean, vi: boolean) {
    // Reuse the guard's refresh instead of attaching a media listener per player.
    if (theme === 'system') applyTheme()
    const seconds = Math.ceil(ms / 1000)
    const text = seconds
      ? `0${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
      : vi
        ? 'Vẫn muốn xem'
        : 'Watch this video'
    if (watch.textContent !== text) {
      watch.textContent = text
      watch.classList.toggle('ready', seconds === 0)
    }
    const disabled = !!seconds && selected
    if (watch.disabled !== disabled) watch.disabled = disabled
    const label = !selected ? (vi ? 'Chọn video này' : 'Select this video') : text
    if (watch.ariaLabel !== label) watch.ariaLabel = label
  }
  return { host, update, timer, showFull, remove }
}
