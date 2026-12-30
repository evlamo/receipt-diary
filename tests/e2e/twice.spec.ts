import type { Locator, Page } from '@playwright/test'
import { expect, heading, open, press, slip, stored, test } from './help.ts'

/** Two presses at one spot, as far apart as somebody's double click or double tap. */
async function twice(page: Page, on: Locator, finger: boolean) {
  await on.scrollIntoViewIfNeeded()
  const b = (await on.boundingBox())!
  const [x, y] = [b.x + b.width / 2, b.y + b.height / 2]
  const once = () => (finger ? page.touchscreen.tap(x, y) : page.mouse.click(x, y))
  await once()
  await page.waitForTimeout(120)
  await once()
  // Long enough for anything the second press may have started.
  await page.waitForTimeout(500)
}
const number = (page: Page, group: string, n: string) => page.getByRole('group', { name: group }).getByRole('radio', { name: n })
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

test('a double click on a number picks it, and a later press takes it back', async ({ page, isMobile }) => {
  await open(page, [], { path: '/check-in/2026-12-29/1' })
  await twice(page, number(page, 'Mood', '4'), isMobile)
  await expect(number(page, 'Mood', '4')).toBeChecked()
  // Quick presses on different numbers are all meant.
  await number(page, 'Energy', '2').click()
  await number(page, 'Focus', '3').click()
  await number(page, 'Focus', '4').click()
  await expect(number(page, 'Energy', '2')).toBeChecked()
  await expect(number(page, 'Focus', '4')).toBeChecked()
  await number(page, 'Mood', '4').click()
  await expect(number(page, 'Mood', '4')).not.toBeChecked()
})

test('a double click on Skip, Next or Get receipt goes on by one screen', async ({ page, isMobile }) => {
  await open(page, [], { path: '/receipts' })
  await page.getByRole('link', { name: 'Today' }).click()
  await twice(page, button(page, 'Check in'), isMobile)
  await heading(page, 'How was the day?')
  await expect(page.getByRole('radio', { checked: true })).toHaveCount(0)
  await twice(page, button(page, 'Skip'), isMobile)
  await heading(page, 'What went well?')
  await page.getByLabel('What went well?').fill('Walk')
  await twice(page, button(page, 'Next'), isMobile)
  await heading(page, 'What got missed?')
  await twice(page, button(page, 'Skip'), isMobile)
  await heading(page, 'One thing for tomorrow')
  await twice(page, button(page, 'Get receipt'), isMobile)
  await expect(slip(page)).toContainText('Walk')
  expect(new URL(page.url()).hash).toBe('#/')
  expect((await stored(page))['2026-12-29']!.printed).toBe('2026-12-29T21:41')
})

test('after the receipt, one press on the browser’s back button is where the person was before the check-in', async ({ page }) => {
  await open(page, [], { path: '/receipts' })
  await page.getByRole('link', { name: 'Today' }).click()
  await press(page, 'Check in')
  for (const n of [2, 3, 4]) { await press(page, 'Skip'); await expect(page.getByText(`${n} of 4`)).toBeVisible() }
  await press(page, 'Get receipt')
  await expect(slip(page)).toBeVisible()
  await page.goBack()
  await heading(page, 'Receipts')
  expect(new URL(page.url()).hash).toBe('#/receipts')
})
