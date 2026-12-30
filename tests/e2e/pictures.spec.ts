import { day, expect, open, press, slip, test } from './help.ts'

/** Makes the pictures in docs/images again. Run it with `npm run pictures` after changing how something looks. */
const DAYS = [
  day('2026-12-28', { mood: 3, energy: 2, focus: 4, stress: 3, well: 'Slides are done', missed: 'Dentist call', why: 'forgot', tomorrow: 'Call the dentist at nine', things: [{ label: 'Guitar', answer: 'no' }, { label: 'A walk', answer: 'yes' }] }),
  day('2026-12-27', { mood: 2, energy: 1, stress: 4, missed: 'Laundry\nGroceries', why: 'tired' }),
  day('2026-12-25', { mood: 5, energy: 4, focus: 2, stress: 1, well: 'Everyone at one table' }),
  day('2026-11-30', { well: 'First frost' }),
]

test('the pictures for the docs', async ({ page }) => {
  // As tall as what is on the screen, with the pointer out of the way.
  const shot = async (name: string) => {
    await page.mouse.move(389, 0)
    await page.setViewportSize({ width: 390, height: 300 })
    await page.waitForTimeout(300)
    const height = await page.evaluate(() => Math.ceil(document.querySelector('main')!.lastElementChild!.getBoundingClientRect().bottom + scrollY) + 28)
    await page.setViewportSize({ width: 390, height })
    await page.waitForTimeout(200)
    await page.screenshot({ path: `docs/images/${name}.png` })
  }
  await open(page, DAYS, { name: 'Sam', things: ['Guitar', 'A walk'] })
  await shot('today')
  await press(page, 'Check in')
  for (const [name, n] of [['Mood', '4'], ['Energy', '2'], ['Focus', '3'], ['Stress', '2']] as const) await page.getByRole('group', { name }).getByRole('radio', { name: n }).click()
  await shot('check-in')
  await press(page, 'Next')
  await page.getByLabel('What went well?').fill('Long walk before work\nSoup came out right')
  await press(page, 'Next')
  await page.getByLabel('What got missed?').fill('Expense report')
  await page.getByRole('radio', { name: 'Put it off' }).click()
  await page.getByRole('heading', { level: 1 }).click()
  await shot('missed')
  await press(page, 'Next')
  await page.getByRole('group', { name: 'Guitar' }).getByRole('radio', { name: 'Partly' }).click()
  await page.getByRole('group', { name: 'A walk' }).getByRole('radio', { name: 'Yes' }).click()
  await press(page, 'Next')
  await page.getByLabel('One thing for tomorrow').fill('Expense report before ten')
  await press(page, 'Print receipt')
  await expect(slip(page)).toBeVisible()
  await page.evaluate(() => { Object.defineProperty(navigator, 'canShare', { value: undefined }) })
  const [file] = await Promise.all([page.waitForEvent('download'), press(page, 'Save picture')])
  await file.saveAs('docs/images/receipt.png')
  await page.goto('./#/receipts')
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Receipts' })).toBeVisible()
  await shot('receipts')
  await page.goto('./#/week')
  await expect(page.getByRole('table')).toBeVisible()
  await shot('week')
})
