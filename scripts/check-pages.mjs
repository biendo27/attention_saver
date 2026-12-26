import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { existsSync, readFileSync, mkdtempSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const browser = await chromium.launch({ channel: 'chrome' })
try {
  const root = mkdtempSync(resolve(tmpdir(), 'attention-pages-'))
  const privacy = resolve(root, 'index.html')
  process.on('exit', () => rmSync(root, { recursive: true, force: true }))
  execFileSync('pandoc', [
    '--from=gfm',
    '--to=html5',
    '--wrap=none',
    '--metadata',
    'title=Attention privacy policy',
    '--template=docs/privacy-page.html',
    'docs/privacy.md',
    '-o',
    privacy,
  ])
  const page = await browser.newPage()
  await page.route(/^https?:/, (route) => route.abort())

  assert.ok(
    await page.evaluate(
      (xml) => new DOMParser().parseFromString(xml, 'application/xml').querySelectorAll('loc').length === 2,
      readFileSync('docs/sitemap.xml', 'utf8'),
    ),
    'Expected sitemap URLs',
  )
  for (const file of [privacy, 'docs/focus/index.html']) {
    await page.goto(pathToFileURL(resolve(file)).href)
    assert.ok(await page.title(), file)
    for (const width of [360, 1280]) {
      await page.setViewportSize({ width, height: 800 })
      await page.evaluate(async () => {
        await Promise.all([...document.images].map((image) => image.decode()))
      })
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        file + ' at ' + width,
      )
    }
    for (const href of await page.locator('[href]').evaluateAll((nodes) => nodes.map((node) => node.href))) {
      if (!href.startsWith('file:')) continue
      const url = new URL(href)
      assert.ok(existsSync(fileURLToPath(url)), href)
      if (url.hash) assert.ok(await page.locator(url.hash).count(), href)
    }
  }
} finally {
  await browser.close()
}
