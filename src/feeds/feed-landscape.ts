import { ridgeline } from '../ui/landscape'

const slopes = [
  [204, 186, 160, 166, 125, 134, 103, 118, 83, 106, 119, 96, 68],
  [222, 194, 174, 144, 166, 139, 151, 126, 141, 114, 143, 121, 95],
  [220, 212, 189, 175, 169, 182, 160, 147, 161, 145, 126, 96, 112],
  [230, 213, 193, 187, 203, 183, 164, 177, 156, 164, 137, 115, 103],
  [237, 219, 212, 199, 195, 206, 195, 187, 199, 173, 165, 146, 127],
  [240, 230, 230, 220, 217, 224, 216, 213, 207, 198, 183, 172, 144],
]

const dawn = 5
const daytimeBoundaries = [
  [dawn, 'night'],
  [11, 'morning'],
  [17, 'afternoon'],
  [20, 'sunset'],
] as const

export function feedLandscape() {
  const frame = document.createElement('div')
  frame.className = 'horizon'
  frame.setAttribute('aria-hidden', 'true')
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('viewBox', '0 0 720 220')
  svg.setAttribute('preserveAspectRatio', 'none')
  const birds = document.createElementNS(ns, 'g')
  birds.setAttribute('class', 'birds')
  for (const wings of ['M528 30q6 0 8 4q2-5 8-6', 'M556 19q4 0 6 3q1-3 5-4', 'M552 41q3 0 5 3q1-3 5-4']) {
    const bird = document.createElementNS(ns, 'path')
    bird.setAttribute('d', wings)
    birds.append(bird)
  }
  svg.append(birds)
  slopes.forEach((heights, i) => {
    const ridge = document.createElementNS(ns, 'path')
    ridge.setAttribute('d', ridgeline(heights, i))
    ridge.setAttribute('fill', 'var(--ridge-' + i + ')')
    svg.append(ridge)
    if (i === 2) {
      const mist = document.createElementNS(ns, 'ellipse')
      mist.setAttribute('class', 'mist')
      mist.setAttribute('cx', '565')
      mist.setAttribute('cy', '146')
      mist.setAttribute('rx', '130')
      mist.setAttribute('ry', '10')
      svg.append(mist)
    }
  })
  frame.append(svg)
  return frame
}

export function watchPeriod(section: HTMLElement) {
  let timer = 0
  function refresh() {
    window.clearTimeout(timer)
    const now = new Date()
    const hour = now.getHours()
    const [endHour, period] = daytimeBoundaries.find(([end]) => hour < end) ?? [24 + dawn, 'night']
    section.dataset.period = period
    const boundary = new Date(now)
    boundary.setHours(endHour, 0, 0, 0)
    timer = window.setTimeout(refresh, boundary.getTime() - now.getTime())
  }
  refresh()
  document.addEventListener('visibilitychange', refresh)
  return () => {
    window.clearTimeout(timer)
    document.removeEventListener('visibilitychange', refresh)
  }
}
