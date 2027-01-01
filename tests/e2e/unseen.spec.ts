import { day, expect, heading, onward, open, press, slip, store, stored, test } from './help.ts'

const date = '2026-12-29'

for (const way of ['an old address', 'the back button']) test(`just after midnight, ${way} can’t start a day that is too old`, async ({ page }) => {
  await open(page, [], { at: '2026-12-29T23:59:00-05:00' })
  if (way === 'the back button') {
    await page.getByRole('link', { name: 'Check in for yesterday' }).click()
    await heading(page, 'How was the day?')
    await press(page, 'Close')
    await heading(page, 'Tuesday, December 29')
  }
  await page.clock.setFixedTime(new Date('2026-12-30T00:01:00-05:00'))
  if (way === 'the back button') await page.goBack()
  else await page.evaluate(() => { location.hash = '#/check-in/2026-12-28/1' })
  await expect(page.getByRole('link', { name: 'Check in for Wednesday' })).toBeVisible()
  await heading(page, 'Tuesday, December 29')
  expect(await stored(page)).toEqual({})
})

test('Keep this tab’s keeps the print time it shows', async ({ page, context }) => {
  const mine = day(date, { well: 'old', printed: `${date}T20:45` })
  const theirs = day(date, { well: 'Other well', printed: `${date}T21:10` })
  await open(page, [mine], { path: `/edit/${date}` })
  const other = await context.newPage()
  await other.goto('./')
  await store(other, theirs)
  await page.getByLabel('What went well?').fill('This well')
  await press(page, 'Save changes')
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('8:45 PM')
  await expect(dialog).toContainText('9:10 PM')
  await press(page, 'Keep this tab’s')
  await expect(dialog).toHaveCount(0)
  await expect(slip(page)).toContainText('8:45 PM')
  expect((await stored(page))[date]).toEqual({ ...mine, well: 'This well', receiptId: expect.any(String) })
})

const draft = day(date, { printed: null, well: 'old', question: 'missed' })

test('an open check-in does not write into a receipt made in another tab unseen', async ({ page, context }) => {
  await open(page, [draft], { path: `/check-in/${date}/3` })
  const other = await context.newPage()
  await other.goto('./')
  const receipt = { ...draft, printed: `${date}T21:41` }
  await store(other, receipt)
  await page.getByLabel('What got missed?').fill('Dentist')
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('9:41 PM')
  expect((await stored(page))[date]).toEqual(receipt)
  await press(page, 'Keep the other tab’s')
  await expect(dialog).toHaveCount(0)
  await expect(slip(page)).toContainText('old')
  expect((await stored(page))[date]).toEqual(receipt)
})

test('an open check-in turns into the receipt when another tab makes it', async ({ page, context }) => {
  await open(page, [draft], { path: `/check-in/${date}/3` })
  await expect(page.getByLabel('What got missed?')).toBeVisible()
  const other = await context.newPage()
  await other.clock.setFixedTime(new Date('2026-12-29T21:41:00-05:00'))
  await other.goto(`./#/check-in/${date}/3`)
  await onward(other)
  await onward(other)
  await expect(slip(other)).toBeVisible()
  await expect(slip(page)).toBeVisible()
  await expect(page.getByText('This check-in already has its receipt. To change it, press Edit.')).toBeVisible()
  await expect(other.getByText('This check-in already has its receipt.')).toHaveCount(0)
})
