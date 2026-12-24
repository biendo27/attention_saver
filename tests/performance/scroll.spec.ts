import { test, protect, expect } from '../e2e/browser'
import { facebook, facebookPages, player } from '../e2e/facebook'

for (let round = 0; round < 5; round++)
  for (const enabled of round % 2 ? [true, false] : [false, true]) {
    test('scroll ' + round + ' guard ' + enabled, async ({ app }) => {
      await facebookPages(app.context)
      if (enabled) await protect(app)
      for (const count of round % 2 ? [20, 0] : [0, 20]) {
        const page = await app.context.newPage()
        const cdp = await app.context.newCDPSession(page)
        let contextId: number | undefined
        cdp.on('Runtime.executionContextCreated', ({ context }) => {
          if (context.origin.startsWith('chrome-extension:')) contextId = context.id
        })
        await cdp.send('Runtime.enable')
        await cdp.send('Performance.enable')
        await page.route(facebook + '/watch/', (route) =>
          route.fulfill({
            contentType: 'text/html',
            body: '<!doctype html><main>' + player.repeat(count) + '<div>Post</div>'.repeat(5000) + '</main>',
          }),
        )
        await page.goto(facebook + '/watch/')
        if (enabled && count) await expect(page.locator('attention-video-gate').first()).toBeAttached()
        await page.waitForTimeout(500)
        if (enabled) {
          expect(contextId).toBeDefined()
          await cdp.send('Runtime.evaluate', {
            contextId,
            expression: `window.scans=0;for(const key of ['querySelectorAll','querySelector']){const query=document[key];document[key]=function(...args){window.scans++;return query.apply(this,args)}}`,
          })
        }
        const metrics = async () => {
          const m = (await cdp.send('Performance.getMetrics')).metrics
          return [
            enabled
              ? ((await cdp.send('Runtime.evaluate', { contextId, expression: 'window.scans' })).result
                  .value as number)
              : 0,
            ...['ScriptDuration', 'LayoutDuration'].map(
              (name) => m.find((x) => x.name === name)!.value * 1000,
            ),
          ]
        }
        const start = await metrics()
        await page.waitForTimeout(3000)
        const idle = await metrics()
        const frames = await page.evaluate(async () => {
          const times: number[] = []
          for (let i = 0; i <= 120; i++) {
            times.push(await new Promise<number>((resolve) => requestAnimationFrame(resolve)))
            if (i < 120) scrollBy(0, 4)
          }
          return times.slice(1).map((t, i) => t - times[i])
        })
        const end = await metrics()
        console.log(
          'SAMPLE',
          JSON.stringify({
            round,
            enabled,
            count,
            idle: idle.map((x, i) => x - start[i]),
            scroll: end.map((x, i) => x - idle[i]),
            frames,
          }),
        )
        await page.close()
      }
    })
  }
