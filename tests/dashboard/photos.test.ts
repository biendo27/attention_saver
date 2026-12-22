import { readFileSync, readdirSync } from 'node:fs'
import { afterEach, expect, it, vi } from 'vitest'
import { photoForDay } from '../../src/browser/photos'

afterEach(() => vi.unstubAllGlobals())

it('pairs every local photo with its photographer, source and both captions', () => {
  vi.stubGlobal('chrome', { runtime: { getURL: (path: string) => path } })
  const credits = readFileSync('public/photo-credits.txt', 'utf8').split('\n')
  const files = readdirSync('public/photos').filter((name) => name.endsWith('.webp'))
  const cycle = files.map((_, i) => photoForDay('2026-01-' + String(i + 1).padStart(2, '0')))
  expect(cycle.map((photo) => photo.url).sort()).toEqual(files.map((name) => 'photos/' + name).sort())
  for (const { url, credit, source, caption } of cycle) {
    const image = url.split('/')[1].split('.')[0]
    const entry = credits.find((line) => line.startsWith('- ' + image + ' — ' + credit + ' ('))
    expect(entry?.endsWith('-' + source.split('/').at(-1) + ')')).toBe(true)
    expect(caption.en.trim()).not.toBe('')
    expect(caption.vi.trim()).not.toBe('')
  }
})
