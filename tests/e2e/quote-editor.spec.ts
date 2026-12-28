import { test, expect, button, capture, state } from './browser'

test('a full quote collection stays editable across pages, searches and imports', async ({
  app: { open, tab },
}) => {
  const page = await open('newtab.html#quotes')
  await button(page, 'New list').click()
  await page.getByLabel('List name').fill('Reading')
  const lines = Array.from(
    { length: 1999 },
    (_, i) => 'Study ' + (i + 1) + ',' + (i === 1703 ? 'Nguyễn Đức' : 'Author'),
  )
  lines[1499] = lines[1500] = 'A duplicate,Tác giả'
  await page.locator('input[type=file]').setInputFiles({
    name: 'reading.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(['text,author', ...lines].join('\n')),
  })
  const dialog = page.getByRole('dialog')
  const input = (number: number) => dialog.getByLabel('Quote ' + number, { exact: true })
  const search = page.getByRole('searchbox', { name: 'Find a quote or author' })
  await expect(input(1)).toHaveValue('Study 1')
  await expect(dialog.locator('textarea')).toHaveCount(20)
  await input(1).fill('A revised thought')
  await button(dialog, 'Next page').click()
  await expect(input(21)).toHaveValue('Study 21')
  expect(await dialog.locator('.af-items').evaluate((el) => el.scrollTop)).toBe(0)
  await input(28).fill('')
  await button(dialog, 'Previous page').click()
  await expect(input(1)).toHaveValue('A revised thought')
  await expect(button(dialog, 'Save list')).toBeDisabled()
  await button(dialog, 'Complete empty quote 28').click()
  await expect(input(28)).toBeFocused()
  await input(28).fill('Repaired')
  await page.setViewportSize({ width: 360, height: 740 })
  await capture(page, 'quotes-360')
  expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
  await search.fill('Nguyễn Đức'.normalize('NFD'))
  await expect(input(1704)).toHaveValue('Study 1704')
  await search.fill('nguyen duc')
  await expect(dialog.locator('textarea')).toHaveCount(1)
  await search.press('Enter')
  await expect(input(1704)).toBeFocused()
  await page.getByLabel('Author 1704').fill('New author')
  await expect(input(1704)).toBeVisible()
  await expect(dialog.getByText('This edit no longer matches your search.')).toBeVisible()
  await search.fill('Missing quote')
  await expect(dialog.getByText('No matches')).toBeVisible()
  await search.press('Escape')
  await expect(input(1)).toHaveValue('A revised thought')
  await button(dialog, 'Add quote').click()
  await expect(input(2000)).toBeFocused()
  await expect(button(dialog, 'Add quote')).toBeDisabled()
  await input(2000).fill('Last quote')
  await page.setViewportSize({ width: 1440, height: 900 })
  await capture(page, 'quotes-full')
  await button(dialog, 'Save list').click()
  await expect(dialog.getByText('Reading (2000)')).toBeVisible()
  const list = (await state(tab)).quotes.lists[0].quotes
  expect(list[0].text).toBe('A revised thought')
  expect(list[27].text).toBe('Repaired')
  expect(list[1703]).toEqual({ text: 'Study 1704', author: 'New author' })
  expect(list[1999].text).toBe('Last quote')
  await button(dialog, 'List options').click()
  await page.getByRole('menuitem', { name: 'Edit' }).click()
  await expect(input(1)).toHaveValue('A revised thought')
  await search.fill('A duplicate')
  await expect(dialog.locator('textarea')).toHaveCount(2)
  await input(1500).fill('Revised duplicate')
  await search.fill('Study 2')
  await button(dialog, 'Remove 2').click()
  await search.fill('Last quote')
  await button(dialog, 'Remove 1999').click()
  await expect(search).toBeFocused()
  await search.fill('')
  await expect(dialog.locator('textarea')).toHaveCount(20)
  await button(dialog, 'Save list').click()
  await expect(dialog.getByText('Reading (1998)')).toBeVisible()
  const expected = list
    .with(1499, { text: 'Revised duplicate', author: 'Tác giả' })
    .toSpliced(1, 1)
    .slice(0, -1)
  const fresh = await open('newtab.html#quotes')
  await expect(fresh.getByText('Reading (1998)')).toBeVisible()
  expect((await state(fresh)).quotes.lists[0].quotes).toEqual(expected)
})
test('removing a quote never takes back focus from a new search before the next paint', async ({ app }) => {
  const page = await app.open('newtab.html#quotes')
  await button(page, 'New list').click()
  const csv = Array.from({ length: 24 }, (_, i) => 'Line ' + (i + 1) + ',Author')
  await page.locator('input[type=file]').setInputFiles({
    name: 'lines.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(csv.join('\n')),
  })
  const search = page.getByRole('searchbox', { name: 'Find a quote or author' })
  await search.fill('Line 2')
  await button(page, 'Remove 2').evaluate(async (node: HTMLButtonElement) => {
    const field = node.closest('dialog')!.querySelector<HTMLInputElement>('input[type=search]')!
    // Move back to search in the same frame, as on a busy device.
    node.click()
    await Promise.resolve()
    field.focus()
    await new Promise(requestAnimationFrame)
  })
  await expect(search).toBeFocused()
  await page.keyboard.press('End')
  await page.keyboard.type('4')
  await expect(page.getByLabel('Quote 23', { exact: true })).toHaveValue('Line 24')
  await expect(page.locator('dialog textarea')).toHaveCount(1)
})
