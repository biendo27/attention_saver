import type { VideoView } from '../core/contracts'

const style = `
:host { all: initial; display:block; container-type:size; isolation:isolate; color-scheme:dark }
* { box-sizing:border-box }
section {
  background:#141818; color:white; height:100%; overflow:auto; text-align:center;
  display:flex; flex-direction:column; font: 500 clamp(14px,2cqw,20px)/1.4 "Segoe UI",Arial,sans-serif;
}
article { margin:auto; width:min(100%,920px); padding:clamp(10px,4cqmin,38px) }
strong { color:#ffaa71; font-size:1.23em; letter-spacing:-.035em }
p { margin:.45em 0 1em; color:#e2e5e4; letter-spacing:-.02em; text-wrap:balance }
h2 { font-size:clamp(21px,5.7cqw,60px); line-height:1.18; letter-spacing:-.05em;
  overflow-wrap:anywhere; text-wrap:balance; padding:.06em 0; margin:0; max-height:max(2.5em,40cqh); overflow:auto; }
footer { display:flex; align-items:center; flex-wrap:wrap; justify-content:center;
  gap:4px 12px; margin-top:clamp(10px,7cqmin,36px); font-size:clamp(13px,1.6cqw,16px) }
button { border:0; background:none; color:#c2cbc8; border-radius:100px;
  font:600 1em/1.25 "Segoe UI",Arial,sans-serif; font-variant-numeric:tabular-nums;
  padding:.8em; cursor:pointer }
button:first-child { color:#141818; background:white; padding:.88em 1.5em }
button:disabled { cursor:default }
button:enabled:hover { background:#ffaa71; color:#141818 }
button:focus-visible { outline:3px solid #ffaa71; outline-offset:2px }
@container (height < 230px) {
  article { padding:8px } p { margin:3px 0 6px } h2 { font-size:20px }
  footer { margin-top:6px }
}
`

export function createCover(full: boolean, leave: () => void, choose: () => void) {
  const host = document.createElement('attention-video-gate')
  host.style.cssText = full ? 'position:fixed;inset:0;z-index:2147483647' : 'position:absolute;z-index:10'
  const root = host.attachShadow({ mode: 'closed' })
  const sheet = document.createElement('style')
  sheet.textContent = style
  const section = document.createElement('section')
  section.setAttribute('aria-labelledby', 'title')
  const article = document.createElement('article')
  const title = document.createElement('strong')
  title.id = 'title'
  const prompt = document.createElement('p')
  const goal = document.createElement('h2')
  goal.dir = 'auto'
  const footer = document.createElement('footer')
  const back = document.createElement('button')
  back.setAttribute('aria-live', 'polite')
  const watch = document.createElement('button')
  back.type = watch.type = 'button'
  footer.append(back, watch)
  article.append(title, prompt, goal, footer)
  section.append(article)
  root.append(sheet, section)
  root.addEventListener('click', (e) => {
    e.stopPropagation()
    e.preventDefault()
    if (!e.isTrusted) return
    if (e.target === back) leave()
    else if (e.target === watch) choose()
  })
  function update({ language, goal: task, retryLabel }: VideoView) {
    const vi = language === 'vi'
    section.lang = language
    title.textContent = vi ? 'Tỉnh lại.' : 'Snap out of it.'
    prompt.textContent = vi
      ? 'Mày định bỏ việc đã hứa với chính mình để xem cái clip nhảm này à?'
      : 'Are you really ditching a promise to yourself for this damn clip?'
    if (!task || task.done)
      prompt.textContent = vi
        ? 'Mày thật sự muốn dành thời gian cho cái clip này à?'
        : 'Do you really want to spend your time on this clip?'
    goal.textContent = !task
      ? vi
        ? 'Chọn mục tiêu hôm nay'
        : 'Choose today’s goal'
      : (task.done ? '✓ ' : '') + task.text
    back.textContent = retryLabel ?? (vi ? 'Quay lại làm việc' : 'Get back to work')
  }
  function timer(ms: number, selected: boolean, vi: boolean) {
    const seconds = Math.ceil(ms / 1000)
    const text = seconds
      ? `0${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
      : vi
        ? 'Vẫn muốn xem'
        : 'Watch this video'
    if (watch.textContent !== text) watch.textContent = text
    watch.disabled = !!seconds && selected
    watch.ariaLabel = !selected ? (vi ? 'Chọn video này' : 'Select this video') : text
  }
  return { host, update, timer }
}
