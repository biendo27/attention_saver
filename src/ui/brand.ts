import mark from '../../public/icon/mark.svg?raw'

// Bundle the same artwork as the popup without requesting an image from the
// host page or exposing any extension resources to websites.
let template: Element | undefined
export function brandLabel(heading: HTMLElement) {
  if (!template) {
    template = new DOMParser().parseFromString(mark, 'image/svg+xml').documentElement
    template.removeAttribute('width')
    template.removeAttribute('height')
    template.querySelector('title')?.remove()
    // Keep SVG indentation out of the heading's text.
    template.replaceChildren(...template.children)
    template.setAttribute('aria-hidden', 'true')
    template.setAttribute('focusable', 'false')
  }
  const label = document.createElement('span')
  heading.className = 'mark'
  heading.append(document.importNode(template, true), label)
  return label
}
