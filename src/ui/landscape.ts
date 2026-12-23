// Draw the same skyline at every size and keep
// it inside the shadow root, with no network, external fonts or page CSS.
const ns = 'http://www.w3.org/2000/svg'
const slopes = [
  [80, 61, 104, 80, 107, 92, 127, 132, 103, 115, 66, 85, 56, 94, 111, 87, 122, 138, 105, 76, 46],
  [68, 100, 110, 140, 124, 153, 130, 163, 175, 153, 178, 149, 128, 143, 121, 114, 147, 166, 136, 113, 72],
  [84, 120, 139, 149, 178, 169, 161, 181, 204, 187, 180, 192, 162, 186, 181, 170, 153, 127, 137, 87, 71],
  [140, 137, 179, 204, 192, 209, 214, 228, 211, 208, 231, 209, 212, 181, 195, 157, 161, 142, 107, 135, 114],
  [151, 177, 202, 233, 222, 236, 246, 252, 250, 259, 243, 253, 239, 228, 233, 211, 186, 165, 177, 163, 138],
]

export function ridgeline(heights: number[], layer: number) {
  let seed = layer + 17
  function noise() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  // Subdivide each 60-unit span, adding successively finer terrain detail.
  function edge(x: number, y: number, end: number, span: number): string {
    if (span < 2) return ' ' + Math.round(x) + ',' + Math.round(y)
    const half = span / 2
    const middle = (y + end) / 2 + (noise() - 0.5) * span * 0.48
    return edge(x, y, middle, half) + edge(x + half, middle, end, half)
  }
  let d = 'M0 280'
  for (let i = 1; i < heights.length; i++) d += edge((i - 1) * 60, heights[i - 1], heights[i], 60)
  const width = (heights.length - 1) * 60
  return d + ' ' + width + ',' + heights.at(-1) + ' ' + width + ',280Z'
}

function build() {
  const frame = document.createElement('div')
  frame.className = 'horizon'
  frame.setAttribute('aria-hidden', 'true')
  const scene = document.createElementNS(ns, 'svg')
  scene.setAttribute('viewBox', '0 0 1200 280')
  scene.setAttribute('preserveAspectRatio', 'none')
  for (const [layer, heights] of slopes.entries()) {
    const path = document.createElementNS(ns, 'path')
    path.setAttribute('d', ridgeline(heights, layer))
    path.setAttribute('fill', 'var(--ridge-' + layer + ')')
    scene.append(path)
  }
  frame.append(scene)
  return frame
}

let template: HTMLDivElement | undefined
export function landscape() {
  template ??= build()
  return template.cloneNode(true)
}
