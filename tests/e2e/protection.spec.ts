import {
  openSettings,
  test,
  expect,
  protect,
  setGoal,
  button,
  accessible,
  capture,
  state,
  permission,
} from './browser'
import { seedProfile } from './profile-fixtures'
import { facebook, facebookPages, expectLocked, player } from './facebook'
import { originsFor } from '../../src/core/protocol'
import { sites } from '../../src/feeds/catalog'
import { quotePool } from '../../src/feeds/quotes'

test('web.facebook.com hides both Reels shortcuts, keeps the composer and shows the Facebook prompt', async ({
  app,
}) => {
  const { tab, context, open } = app
  // Minimum structure observed on the signed-in desktop home page. No account content.
  await context.route('https://web.facebook.com/**', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><html><body>
        <div role="navigation"><a href="/reel/?source=nav">Reels</a></div>
        <div role="complementary"><a href="https://web.facebook.com/reel/?source=menu">Reels</a></div>
        <button>Messenger</button>
        <div role="main" style="width:680px;margin:auto">
          <button>Create a post</button>
          <div class="xgmub6v"><div role="region" aria-label="Stories"><a href="/stories/1">Stories</a></div></div>
          <div class="x1hc1fzr x1unhpq9 x6o7n8i">Feed posts</div>
        </div>
      </body></html>`,
    }),
  )
  const task = 'Viết xong bản đề xuất'
  await setGoal(tab, task)
  const page = await open('https://web.facebook.com/')
  await expect(page.getByRole('link', { name: 'Reels' })).toHaveCount(2)
  await protect(app)
  const popup = await open('popup.html')
  await popup.getByRole('combobox', { name: 'Language' }).selectOption('vi')
  await tab.bringToFront()
  await expect(button(tab, 'Làm ngay')).toBeVisible()
  await popup.close()
  await page.bringToFront()
  await expect(page.getByRole('link', { name: 'Reels' })).toHaveCount(0)
  await expect(page.getByText('Stories')).toBeHidden()
  await expect(page.getByText('Feed posts')).toBeHidden()
  await expect(button(page, 'Create a post')).toBeVisible()
  await expect(button(page, 'Messenger')).toBeVisible()
  await expect(page.locator('attention-feed')).toHaveCount(1)
  const ui = await accessible(page)
  await expect.poll(ui.names).toContain('Quay lại làm việc')
  const prompts = quotePool('vi', (await state(tab)).quotes, 'facebook', { kind: 'goal', title: task })
  // Closing the popup activates the page. Its first foreground quote can
  // arrive after the translated work button is already visible.
  await expect
    .poll(async () => {
      const copy = (await ui.tree()).filter((n) => n.role?.value === 'StaticText').map((n) => n.name?.value)
      return {
        goal: copy.includes(task),
        prompts: prompts.filter((q) => copy.includes('“' + q.text + '”')).length,
      }
    })
    .toEqual({ goal: true, prompts: 1 })
  await capture(page, 'facebook-feed-vi')
})

test('Facebook requires a grant, updates an open tab and detaches after external revocation', async ({
  app,
}) => {
  const { tab, context, open } = app
  await facebookPages(context)
  const page = await open(facebook + '/')
  await expect(page.getByRole('feed')).toBeVisible()
  await expect(page.locator('attention-feed')).toHaveCount(0)
  const popup = await open('popup.html')
  await popup.getByRole('button', { name: 'Choose sites to filter' }).click()
  const facebookSwitch = popup.getByRole('switch', { name: 'Facebook', exact: true })
  await permission(facebookSwitch, false)
  await expect(popup.getByRole('alert')).toContainText('Allow access')
  await expect(facebookSwitch).toBeVisible()
  await expect(facebookSwitch).not.toBeChecked()
  expect((await state(tab)).sites.facebook.enabled).toBe(false)
  await expect(page.locator('attention-feed')).toHaveCount(0)
  await permission(facebookSwitch)
  await expect(popup.getByRole('status')).toContainText('Filtering 1 site')
  await popup.close()
  await page.bringToFront()
  const ui = await accessible(page)
  await expect(page.locator('[role=feed]')).toBeHidden()
  await expect(page.getByText('Stories')).toBeHidden()
  await expect(page.getByText('Reels')).toBeHidden()
  await expect(page.getByText('Messenger')).toBeVisible()
  await expect(page.locator('attention-feed')).toBeVisible()
  await expect.poll(ui.names).toContain('Open Attention')
  await capture(page, 'feed')
  expect(await ui.names()).not.toContain('Hold to snooze · 5 min')
  expect(await ui.names()).not.toContain('Quote options')
  await page.getByRole('link', { name: 'Messenger' }).press('Tab')
  const focused = async () =>
    (await ui.tree()).find(
      (n) => n.role?.value === 'button' && n.properties?.some((p) => p.name === 'focused' && p.value.value),
    )?.name?.value
  await expect.poll(focused).toBe('Open Attention')
  await page.keyboard.press('Alt+q')
  await expect.poll(ui.names).toContain('Next quote')
  await page.keyboard.press('Alt+q')
  await expect.poll(ui.names).not.toContain('Next quote')
  await page.keyboard.press('Alt+q')
  await expect.poll(ui.names).toContain('Next quote')
  await page.keyboard.press('Escape')
  await expect.poll(ui.names).not.toContain('Next quote')
  await page.locator('main').evaluate((main) => {
    main.innerHTML = '<input aria-label="Search"><div contenteditable="true">Compose</div>'
  })
  for (const field of [page.getByLabel('Search'), page.getByText('Compose')]) {
    await field.press('Alt+q')
    await expect(field).toBeFocused()
    expect(await ui.names()).not.toContain('Next quote')
  }
  expect((await state(tab)).sites.facebook.snoozedUntil).toBe(0)
  await tab.bringToFront()
  await openSettings(tab)
  await button(tab, 'Feed filters & quotes').click()
  await tab.getByRole('combobox', { name: 'Pause duration' }).selectOption('15')
  const beforePause = Date.now()
  await button(tab, 'Pause filters').press('Enter')
  await expect(button(tab, 'Resume now')).toBeVisible()
  await page.bringToFront()
  await expect(page.getByRole('feed')).toBeVisible()
  expect((await state(tab)).sites.facebook.snoozedUntil).toBeGreaterThanOrEqual(beforePause + 15 * 60_000)
  await page.goto(facebook + '/watch/?v=17')
  await expectLocked(page)
  await ui.click('Get back to work')
  await expect(page.getByRole('textbox', { name: 'What is your main goal for today?' })).toBeFocused()
  expect((await state(tab)).timer).toBeNull()
  await page.goto(facebook + '/reel/25')
  await expectLocked(page)
  const origins = originsFor(sites.find((s) => s.id === 'facebook')!)
  await tab.evaluate((origins) => chrome.permissions.remove({ origins }), origins)
  await expect.poll(async () => (await state(tab)).sites.facebook.enabled).toBe(false)
  await expect(page.locator('attention-video-gate')).toHaveCount(0)
  await expect.poll(() => tab.evaluate(() => chrome.scripting.getRegisteredContentScripts())).toEqual([])
  await page.reload()
  await expect(page.locator('attention-video-gate')).toHaveCount(0)
})

test('Vietnamese warning names the goal, preserves private fields and resumes the same session in one click', async ({
  app,
}) => {
  const { tab, context, open } = app
  await facebookPages(context)
  await context.route('https://work.example/**', (route) => route.fulfill({ body: 'Work document' }))
  const goal = 'Viết xong bản đề xuất'
  await setGoal(tab, goal, 'https://work.example/target')
  await protect(app)
  const popup = await open('popup.html')
  await popup.getByRole('combobox', { name: 'Language' }).selectOption('vi')
  await tab.bringToFront()
  await expect(button(tab, 'Làm ngay')).toBeVisible()
  await popup.close()
  const page = await open(facebook + '/reels/88')
  await expectLocked(page)
  const ui = await accessible(page)
  await expect.poll(ui.names).toContain('Quay lại làm việc')
  const visible = (await ui.tree()).filter((n) => n.role?.value === 'StaticText').map((n) => n.name?.value)
  expect(visible).toContain('Tỉnh con mẹ mày lại!')
  expect(visible).toContain('Mày có 3 phút đứng chờ xem rác mà đéo có 3 phút bắt tay vào việc này à?')
  expect(visible).toContain(goal)
  await capture(page, 'gate-vi')
  expect(await page.evaluate(() => document.documentElement.outerHTML)).not.toContain(goal)
  const access = await tab.evaluate(async () => {
    const [target] = await chrome.tabs.query({ url: 'https://www.facebook.com/*' })
    const [attempt] = await chrome.scripting.executeScript({
      target: { tabId: target.id! },
      func: async () => {
        let hasFullState = false
        try {
          hasFullState = !!(await chrome.storage.local.get('attention')).attention
        } catch {
          /* denied */
        }
        const read = await chrome.runtime.sendMessage({ kind: 'read' })
        const view = await chrome.runtime.sendMessage({ kind: 'site-view' })
        return { hasFullState, readable: read.ok, view: view.data }
      },
    })
    return attempt.result
  })
  expect(access).toMatchObject({ hasFullState: false, readable: false, view: { goal: { text: goal } } })
  expect(Object.keys(access!.view.goal).sort()).toEqual(['done', 'text'])
  expect(Object.keys(access!.view).sort()).toEqual([
    'goal',
    'goalId',
    'language',
    'preferences',
    'quote',
    'revision',
    'siteId',
  ])
  expect(JSON.stringify(access!.view)).not.toContain('work.example')
  await ui.click('Quay lại làm việc')
  await expect(page).toHaveURL('https://work.example/target')
  await tab.bringToFront()
  await button(tab, 'Tạm dừng').click()
  const previous = (await state(tab)).timer!
  expect(previous.startedAt).toBeNull()
  await page.goto(facebook + '/watch/?v=21')
  await page.bringToFront()
  await expect.poll(ui.names).toContain('Quay lại làm việc')
  await ui.click('Quay lại làm việc')
  await expect(page).toHaveURL('https://work.example/target')
  const resumed = (await state(tab)).timer!
  expect(resumed.id).toBe(previous.id)
  expect(resumed.remainingMs).toBe(previous.remainingMs)
  expect(resumed.startedAt).not.toBeNull()
})

test('group, profile, direct links, history, reinsertion and chat isolation', async ({ app }) => {
  await facebookPages(app.context)
  await protect(app)
  const page = await app.open(facebook + '/groups/study')
  const ui = await accessible(page)
  await expectLocked(page)
  await expect(page.locator('main')).toBeVisible()
  const gate = page.locator('attention-video-gate')
  expect(await gate.boundingBox()).toEqual(await page.locator('video').boundingBox())
  await capture(page, 'inline-video')
  const go = (path: string) => page.evaluate((path) => history.pushState({}, '', path), path)
  for (const path of ['/profile.php?id=42', '/someone/posts/9482']) {
    await go(path)
    await expectLocked(page)
    await expect(gate).toHaveCSS('position', 'absolute')
  }
  for (const path of [
    '/reel/10',
    '/reels/',
    '/watch/?v=12',
    '/video.php?v=74',
    '/person/videos/38',
    '/share/v/abc/',
  ]) {
    await go(path)
    await expectLocked(page)
    await expect(gate).toHaveCSS('position', 'fixed')
    await expect.poll(ui.seconds).toBeGreaterThanOrEqual(179)
  }
  await page.evaluate(() => document.querySelector('video')!.remove())
  await expect(gate).toBeVisible()
  await page.evaluate((markup) => document.body.insertAdjacentHTML('beforeend', markup), player)
  await expectLocked(page)
  await page.evaluate(() => document.querySelector('attention-video-gate')!.remove())
  await expectLocked(page)
  // Some versions need a native dialog around the closed shadow host.
  await gate.evaluate((host) => host.closest('dialog')?.remove())
  await expectLocked(page)
  await expect(gate).toHaveCount(1)
  await expect.poll(ui.seconds).toBeGreaterThan(0)
  for (const path of ['/messages/t/12', '/calls/21', '/search/posts/?q=abc']) {
    await go(path)
    await expect(gate).toHaveCount(0)
    await expect(page.locator('dialog:modal')).toHaveCount(0)
    await expect(page.locator('video')).toHaveCSS('opacity', '1')
    await expect(page.locator('video')).toHaveJSProperty('muted', false)
  }
  await page.evaluate(() => history.go(-3))
  await expectLocked(page)
  await go('/groups/study')
  await page.evaluate((markup) => {
    const chat = document.createElement('aside')
    chat.dataset.pagelet = 'ChatTab'
    chat.innerHTML = markup
    document.body.append(chat)
  }, player)
  await expect(page.locator('aside video')).toHaveCSS('opacity', '1')
  await expect(gate).toHaveCount(1)
})

test('a live call stays uncovered beside a locked group video without camera access', async ({ app }) => {
  await facebookPages(app.context)
  await protect(app)
  const page = await app.open(facebook + '/groups/study')
  await expectLocked(page)
  await page.evaluate(async () => {
    const canvas = document.createElement('canvas')
    const video = document.createElement('video')
    video.id = 'conference'
    video.srcObject = canvas.captureStream(1)
    document.body.append(video)
    canvas.getContext('2d')!.fillRect(0, 0, 80, 80)
    await video.play()
  })
  const call = page.locator('#conference')
  await expect(call).toHaveJSProperty('paused', false)
  await expect(call).toHaveJSProperty('muted', false)
  await expect(call).toHaveCSS('opacity', '1')
  expect(
    await call.evaluate((video) => {
      const { x, y, width, height } = video.getBoundingClientRect()
      return document.elementFromPoint(x + width / 2, y + height / 2) === video
    }),
  ).toBe(true)
  await expect(page.locator('attention-video-gate')).toHaveCount(1)
  await expectLocked(page)
})

test('a late media source starts at three minutes, and a stale goal offers a safe retry', async ({ app }) => {
  await facebookPages(app.context)
  await setGoal(app.tab, 'Old priority')
  await protect(app)
  const page = await app.open(facebook + '/reel/77')
  const ui = await accessible(page)
  await expectLocked(page)
  await expect.poll(async () => (await ui.tree()).some((n) => n.name?.value === 'Old priority')).toBe(true)
  await page.evaluate(() => {
    const video = document.querySelector('video')!
    video.removeAttribute('src')
    video.poster = 'data:image/gif;base64,R0lGODlhAQABAAAAACw='
    video.load()
  })
  await page.waitForTimeout(2200)
  expect(await ui.seconds()).toBe(180)
  await page.evaluate(() => {
    document.querySelector('video')!.src = '/fixture-media?id=3'
  })
  await expectLocked(page)
  await expect.poll(ui.seconds).toBeLessThan(180)
  // Reproduce an open page missing a change signal while its service worker was asleep.
  const old = await state(app.tab)
  await seedProfile(app.tab, {
    ...old,
    revision: old.revision + 1,
    goal: { ...old.goal!, id: 'updated-goal', text: 'Latest priority' },
  })
  await ui.click('Get back to work')
  await expect.poll(ui.names).toContain('Couldn’t open · Retry')
  await expect.poll(async () => (await ui.tree()).some((n) => n.name?.value === 'Latest priority')).toBe(true)
  await expectLocked(page)
  await ui.click('Couldn’t open · Retry')
  await expect(page.getByRole('heading', { name: 'Latest priority' })).toBeVisible()
  await expect(page.getByRole('timer')).toBeVisible()
})
