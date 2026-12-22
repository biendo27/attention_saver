import { Component, createRef, type ReactNode } from 'react'

interface Props {
  expanded: boolean
  children: ReactNode
}

const faces = '.ad-welcome, .ad-clock-face, .ad-phase, .ad-over, .ad-controls, .ad-mini'

function lineCount(heading: HTMLElement) {
  const text = (heading.querySelector('button') ?? heading).firstChild
  if (!text) return 0
  const range = document.createRange()
  range.selectNodeContents(text)
  return range.getClientRects().length
}

function captureTitle(heading: HTMLElement) {
  const { fontSize, lineHeight, letterSpacing, fontWeight, opacity } = getComputedStyle(heading)
  const copy = document.createElement('div')
  copy.className = 'ad-exit-title'
  copy.textContent = heading.textContent
  const button = heading.querySelector('button')
  const paddingInline = button ? getComputedStyle(button).paddingInline : '0px'
  Object.assign(copy.style, { fontSize, lineHeight, letterSpacing, fontWeight, paddingInline })
  return {
    box: heading.getBoundingClientRect(),
    height: heading.offsetHeight,
    lines: lineCount(heading),
    font: parseFloat(fontSize),
    copy,
    opacity,
  }
}

function capture(main: HTMLElement) {
  const title = main.querySelector('h1')
  return {
    title: title && captureTitle(title),
    layers: Array.from(main.querySelectorAll<HTMLElement>(faces), (el) => ({
      copy: el.cloneNode(true) as HTMLElement,
      box: el.getBoundingClientRect(),
      opacity: getComputedStyle(el).opacity,
    })),
  }
}

// Measure the outgoing layout immediately before React replaces it. The live
// controls and timer can then switch synchronously, even during a reversal.
export class FocusStage extends Component<Props> {
  private main = createRef<HTMLElement>()
  private exit = createRef<HTMLDivElement>()

  getSnapshotBeforeUpdate(previous: Props) {
    if (
      previous.expanded === this.props.expanded ||
      document.hidden ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return null
    return capture(this.main.current!)
  }

  componentDidUpdate(previous: Props, _: unknown, snapshot: ReturnType<typeof capture> | null) {
    if (previous.expanded === this.props.expanded) return
    const exit = this.exit.current!
    const interrupted = exit.querySelector('.ad-welcome, .ad-clock-face')
    const returning = interrupted ? getComputedStyle(interrupted).opacity : '0'
    exit.replaceChildren()
    if (!snapshot) return

    const main = this.main.current!
    const title = main.querySelector('h1')
    if (snapshot.title?.height && title) {
      const { box: from, height, lines } = snapshot.title
      const to = title.getBoundingClientRect()
      // A transform alone replaces all line breaks on frame one. Fade
      // between the two real layouts while the heading moves into place.
      if (!interrupted && lines !== lineCount(title)) {
        snapshot.layers.push(snapshot.title)
        title.animate([{ opacity: 0 }, { opacity: 0, offset: 0.32 }, { opacity: 1 }], {
          duration: 250,
          easing: 'ease-in-out',
        })
      }
      const dx = from.x + from.width / 2 - (to.x + to.width / 2)
      const dy = from.y + from.height / 2 - (to.y + to.height / 2)
      // Include any in-flight scale, without stretching text when a long goal wraps.
      const font = snapshot.title.font * (from.height / height)
      const scale = Math.min(font / parseFloat(getComputedStyle(title).fontSize), main.clientWidth / to.width)
      title.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${scale})` }, { transform: 'none' }], {
        duration: 430,
        easing: 'cubic-bezier(.32, 0, .16, 1)',
      })
    }

    if (this.props.expanded && !interrupted) {
      main.querySelector('.ad-arc-track')?.animate([{ strokeDashoffset: '1' }, { strokeDashoffset: '0' }], {
        duration: 660,
        easing: 'cubic-bezier(.25, .72, .22, 1)',
      })
    }
    const direction = this.props.expanded ? 1 : -1
    const origin = exit.getBoundingClientRect()
    for (const { copy, box, opacity } of snapshot.layers) {
      Object.assign(copy.style, {
        position: 'absolute',
        margin: '0',
        left: box.x - origin.x + 'px',
        top: box.y - origin.y + 'px',
        width: box.width + 'px',
        height: box.height + 'px',
      })
      exit.append(copy)
      const fade = copy.animate([{ opacity }, { opacity: 0, translate: `0 ${-16 * direction}px` }], {
        duration: copy.matches('.ad-over') ? 90 : 160,
        easing: 'ease-in-out',
        fill: 'forwards',
      })
      fade.onfinish = () => copy.remove()
    }
    for (const el of main.querySelectorAll(faces + ', .ad-minimize, .ad-end')) {
      const delay = el.matches('.ad-over, .ad-controls, .ad-mini') ? 195 : 135
      el.animate(
        [
          { opacity: returning, translate: `0 ${18 * direction * (1 - Number(returning))}px` },
          { opacity: 1, translate: 'none' },
        ],
        {
          duration: 445 - delay,
          delay: interrupted ? 0 : delay,
          fill: 'backwards',
          easing: 'cubic-bezier(.2, .65, .25, 1)',
        },
      )
    }
  }

  render() {
    return (
      <>
        <main ref={this.main}>{this.props.children}</main>
        <div className="ad-exit" inert aria-hidden="true" ref={this.exit} />
      </>
    )
  }
}
