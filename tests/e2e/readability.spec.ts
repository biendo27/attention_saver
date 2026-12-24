import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import type { Page } from '@playwright/test'
import { photoTone } from '../../src/browser/photos'
import { bundle, button, expect, setGoal, test } from './browser'

// Sample the composited photo and gradients behind the actual text boxes. Hiding
// the foreground preserves layout and avoids counting white glyphs as background.
async function contrast(tab: Page, photo: string) {
  await tab.evaluate(
    async ({ name, tone }) => {
      const image = new Image()
      image.src = chrome.runtime.getURL('photos/' + name)
      await image.decode()
      const root = document.querySelector<HTMLElement>('.attention-dashboard')!
      root.dataset.tone = tone
      root.style.backgroundImage = 'url("' + image.src + '")'
      // Decoding the source does not paint the inherited, blurred photo layer.
      // Give the compositor a frame before hiding the foreground for sampling.
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      )
    },
    { name: photo, tone: photoTone(photo.replace(/\.webp$/, '')) },
  )
  // The header now fades out. Stop that transition for this background-only
  // capture so white foreground glyphs cannot be sampled as the backing color.
  const pixels = await tab.screenshot({
    style: '.attention-dashboard > * { transition: none !important; opacity: 0 !important }',
  })
  return tab.evaluate(async (data) => {
    const image = new Image()
    image.src = 'data:image/png;base64,' + data
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = innerWidth
    canvas.height = innerHeight
    const context = canvas.getContext('2d', { willReadFrequently: true })!
    context.drawImage(image, 0, 0, innerWidth, innerHeight)
    const channel = Array.from({ length: 256 }, (_, i) => {
      const v = i / 255
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
    })
    const luminance = (r: number, g: number, b: number) =>
      0.2126 * channel[r] + 0.7152 * channel[g] + 0.0722 * channel[b]
    const labels = [
      'time',
      '.ad-arc + .ad-counter',
      '.ad-phase',
      '.ad-focus h1',
      '.ad-controls button',
      '.ad-focus .ad-end svg',
      '.ad-focus .ad-minimize svg',
      '.ad-header span',
      '.ad-header strong',
      '.ad-launchers button svg',
      '.ad-welcome span',
      '.ad-editor label',
      '.ad-editor textarea',
      '.ad-over',
      'h1 button',
      'blockquote button>span',
      '.ad-footer .ad-credit button svg',
    ]
    return labels.flatMap((selector) =>
      [...document.querySelectorAll(selector)]
        .filter((item) => item.getClientRects().length > 0)
        .map((item) => {
          const style = getComputedStyle(item)
          const [red, green, blue] = style.color.match(/\d+/g)!.map(Number)
          const range = document.createRange()
          range.selectNodeContents(item)
          let brightest = 0
          const bounds =
            item instanceof HTMLTextAreaElement || item instanceof SVGElement
              ? item.getClientRects()
              : range.getClientRects()
          for (const rect of bounds) {
            if (rect.width < 1 || rect.height < 1) continue
            const { data } = context.getImageData(rect.x, rect.y, rect.width, rect.height)
            for (let i = 0; i < data.length; i += 4) {
              brightest = Math.max(brightest, luminance(data[i], data[i + 1], data[i + 2]))
            }
          }
          const ratio = (luminance(red, green, blue) + 0.05) / (brightest + 0.05)
          return {
            selector,
            ratio,
            minimum: item instanceof SVGElement || parseFloat(style.fontSize) >= 24 ? 3 : 4.5,
          }
        }),
    )
  }, pixels.toString('base64'))
}

for (const screen of ['question', 'priority'])
  test(
    'daily photos preserve contrast for the ' + screen + ', clock, greeting and footer',
    async ({ app: { tab } }) => {
      test.setTimeout(90_000)
      const photos = readdirSync(join(bundle, 'photos')).filter((name) => name.endsWith('.webp'))
      expect(photos).toHaveLength(8)
      if (screen === 'priority') await setGoal(tab, 'Finish the proposal')
      await tab.evaluate(() => document.fonts.ready)
      for (const [width, height] of [
        [375, 812],
        [768, 1024],
        [1366, 768],
        [1440, 900],
        [1920, 1080],
      ]) {
        await tab.setViewportSize({ width, height })
        let label = Infinity
        for (const photo of photos) {
          const readings = await contrast(tab, photo)
          const selectors = readings.map((r) => r.selector)
          expect(selectors).toEqual(
            expect.arrayContaining([
              'time',
              '.ad-welcome span',
              '.ad-header strong',
              ...(width > 730 ? ['.ad-header span'] : []),
              '.ad-launchers button svg',
              'blockquote button>span',
              '.ad-footer .ad-credit button svg',
              ...(screen === 'question'
                ? ['.ad-editor label', '.ad-editor textarea']
                : ['.ad-over', 'h1 button']),
            ]),
          )
          for (const { selector, ratio, minimum } of readings) {
            expect(ratio, [photo, width, selector].join(' ')).toBeGreaterThanOrEqual(minimum)
            if (selector === '.ad-over' || selector === '.ad-editor label') label = Math.min(label, ratio)
          }
        }
        console.log('Minimum', screen, 'label contrast at', width, 'px', label.toFixed(2))
      }
    },
  )

test('Focus keeps the numbers, action and task legible over all eight blurred photos', async ({
  app: { tab },
}) => {
  test.setTimeout(90000)
  const photos = readdirSync(join(bundle, 'photos')).filter((n) => n.endsWith('.webp'))
  await setGoal(tab, 'Write first draft')
  await button(tab, 'Start now').click()
  await expect(tab.getByRole('timer')).toBeVisible()
  await expect
    .poll(() =>
      tab.locator('.attention-dashboard').evaluate((root) => getComputedStyle(root, '::after').opacity),
    )
    .toBe('1')
  for (const width of [375, 768, 1440]) {
    await tab.setViewportSize({ width, height: 900 })
    let lowest = Infinity
    for (const name of photos) {
      const measurements = (await contrast(tab, name)).filter((r) =>
        /arc|phase|ad-focus|ad-controls/.test(r.selector),
      )
      expect(measurements).toHaveLength(6)
      for (const { selector, ratio, minimum } of measurements) {
        expect(ratio, [name, width, selector].join(' ')).toBeGreaterThanOrEqual(minimum)
        lowest = Math.min(lowest, ratio)
      }
    }
    console.log('Minimum Focus contrast', width, lowest.toFixed(2))
  }
})
