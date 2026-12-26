import { button, capture, chooseVietnamese, expect, state, test } from './browser'
import { command, enable, save } from './insights-support'

for (const weekly of [false, true]) {
  const kind = weekly ? 'weekly' : 'daily'
  test(`a ${kind} reminder describes Review without renaming it and opens the due period`, async ({
    app: { tab, open },
  }) => {
    const { settings } = await enable(tab)
    await save(tab, {
      ...settings,
      dailyReview: true,
      weeklyDay: weekly ? new Date().getDay() : -1,
      reviewHour: 0,
    })
    expect(await command(tab, { op: 'due' })).toBe(kind)
    if (weekly) {
      const popup = await open('popup.html')
      await chooseVietnamese(popup)
      await expect.poll(async () => (await state(tab)).language).toBe('vi')
      await popup.close()
    }
    const page = await open('newtab.html#insights')
    const name = weekly ? 'Nhìn lại' : 'Review'
    const dialog = page.getByRole('dialog')
    const period = dialog.getByRole('combobox', { name: weekly ? 'Khoảng thời gian' : 'Period', exact: true })
    await period.selectOption('yesterday')
    const review = dialog.locator('nav button').filter({ hasText: name })
    await expect(review).toHaveAccessibleName(name)
    await expect(review).toHaveAccessibleDescription(
      weekly ? 'Đến giờ nhìn lại tuần qua' : 'Daily review due',
    )
    const reminder = review.getByText(weekly ? 'Tuần qua' : 'Today', { exact: true })
    await expect(reminder).toBeVisible()
    await capture(page, 'review-due-' + kind)
    await button(dialog, name).focus()
    await page.keyboard.press('Enter')
    await expect(period).toHaveValue(weekly ? 'lastSeven' : 'today')
    await expect(review).toHaveAttribute('aria-current', 'page')
    await expect(reminder).toHaveCount(0)
    await expect(review).toBeFocused()
    await expect(review).toHaveAccessibleDescription('')
    await expect(review).toHaveAccessibleName(name)
    expect(await command(tab, { op: 'due' })).toBeNull()
  })
}
