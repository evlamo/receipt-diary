import { readFileSync } from 'node:fs'
import { bands, day, EVENING, expect, heading, open, press, slip, sound, stored, test } from './help.ts'

test('from the first visit to a printed receipt and its picture', async ({ page }) => {
  await page.clock.setFixedTime(new Date(EVENING))
  await page.goto('./')
  await heading(page, 'A receipt for your day')
  await expect(page.getByText('A short evening diary, printed like a store receipt. Good day or bad, the total is always one day.')).toBeInViewport({ ratio: 1 })
  // The label comes first, so nobody takes the receipt for their own.
  const [label, example] = await Promise.all([page.getByText('An example', { exact: true }).boundingBox(), slip(page).boundingBox()])
  expect(label!.y + label!.height).toBeLessThanOrEqual(example!.y)
  await expect(page.getByText('This is a diary, not medical or mental health help.')).toBeVisible()
  await expect(page.getByText('Anyone who uses this browser can read it.')).toBeVisible()
  await expect(page.getByText('Clearing this browser’s data deletes your receipts, so save a backup now and then.')).toBeVisible()
  await press(page, 'Start')
  await page.getByLabel('Name').fill('Sam')
  await press(page, 'Next')
  await page.getByLabel('Thing 1').fill('Guitar')
  await press(page, 'Next')

  await heading(page, 'Tuesday, December 29')
  await press(page, 'Check in')
  await heading(page, 'How was the day?')
  await page.getByRole('group', { name: 'Mood' }).getByRole('radio', { name: '4' }).click()
  await page.getByRole('group', { name: 'Stress' }).getByRole('radio', { name: '2' }).click()
  // Any faster is a double click, and does not take the number back.
  await page.waitForTimeout(400)
  await page.getByRole('group', { name: 'Stress' }).getByRole('radio', { name: '2' }).click()
  await press(page, 'Next')
  await page.getByLabel('What went well?').fill('Long walk before work\nSoup came out right')
  await press(page, 'Next')
  await expect(page.getByRole('group', { name: 'Why?' })).toHaveCount(0)
  await page.getByLabel('What got missed?').fill('Expense report')
  await page.getByRole('radio', { name: 'Put it off' }).click()
  await press(page, 'Next')
  await page.getByRole('group', { name: 'Guitar' }).getByRole('radio', { name: 'Partly' }).click()
  await press(page, 'Next')
  await page.getByLabel('One thing for tomorrow').fill('Call at nine')
  await press(page, 'Get receipt')

  await expect(slip(page)).toContainText('Tuesday, December 29, 2026')
  expect((await slip(page).locator('p').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').toLowerCase())).toEqual([
    'receipt', 'tuesday, december 29, 2026', 'sam 9:41 pm', 'mood 4 / 5', 'went well', 'long walk before work', 'soup came out right',
    'missed', 'expense report', 'why put it off', 'guitar partly', 'for tomorrow', 'call at nine', 'total 1 day', 'nothing owed for this day',
  ])

  await page.evaluate(() => { Object.defineProperty(navigator, 'canShare', { value: undefined }) })
  const [file] = await Promise.all([page.waitForEvent('download'), press(page, 'Save picture')])
  expect(file.suggestedFilename()).toBe('receipt-2026-12-29.png')
  const png = readFileSync(await file.path())
  expect(png.subarray(1, 4).toString()).toBe('PNG')
  expect(png.readUInt32BE(16)).toBe(1080)
  // The fifteen lines above, and the barcode.
  expect(await bands(page, png)).toBe(16)

  // The back button goes to where the check-in was opened, not through its questions.
  await page.goBack()
  await expect(page.getByLabel('What should it ask', { exact: false })).toHaveCount(0)
  await expect(page.getByLabel('One thing for tomorrow')).toHaveCount(0)
})

test('everything can be skipped, and the receipt still ends like any other', async ({ page }) => {
  await page.clock.setFixedTime(new Date(EVENING))
  await page.goto('./')
  for (const b of ['Start', 'Skip']) await press(page, b)
  await heading(page, 'What should it ask you about each night?')
  await press(page, 'Skip')
  await press(page, 'Check in')
  for (const h of ['How was the day?', 'What went well?', 'What got missed?']) { await heading(page, h); await press(page, 'Skip') }
  await heading(page, 'One thing for tomorrow')
  await press(page, 'Get receipt')
  await expect(slip(page)).toContainText('Nothing written down')
  await expect(slip(page)).toContainText('Nothing owed for this day')
  await page.reload()
  await expect(slip(page)).toBeVisible()
})

test('answers are saved as they are given, and the check-in goes on where it stopped', async ({ page }) => {
  await open(page)
  await press(page, 'Check in')
  await page.getByRole('group', { name: 'Mood' }).getByRole('radio', { name: '3' }).click()
  await press(page, 'Next')
  await page.getByLabel('What went well?').fill('Half a tho')
  await expect.poll(async () => (await stored(page))['2026-12-29']?.well).toBe('Half a tho')
  await page.goto('./#/')
  await page.reload()
  await press(page, 'Continue')
  await heading(page, 'What went well?')
  await expect(page.getByLabel('What went well?')).toHaveValue('Half a tho')
  await press(page, 'Next')
  await heading(page, 'What got missed?')
  await press(page, 'Back')
  await expect(page.getByLabel('What went well?')).toHaveValue('Half a tho')
})

test('the browser’s back button goes back one question, and keeps what was just typed', async ({ page }) => {
  await open(page)
  await press(page, 'Check in')
  await press(page, 'Skip')
  await page.getByLabel('What went well?').fill('Typed a moment ago')
  await page.goBack()
  await heading(page, 'How was the day?')
  expect((await stored(page))['2026-12-29']!.well).toBe('Typed a moment ago')
})

test('past receipts can be opened, edited and deleted', async ({ page }) => {
  await open(page, [day('2026-12-28', { well: 'Slides', mood: 3 }), day('2026-11-30', { missed: 'Laundry' }), day('2025-12-24', { printed: null, mood: 2 })], { path: '/receipts' })
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(['December 2026', 'November 2026', 'December 2025'])
  await expect(page.getByRole('main').getByRole('listitem')).toHaveText([/Mon, Dec 28\s*Slides/, /Mon, Nov 30\s*Laundry/, /Wed, Dec 24\s*Not finished/])
  await page.getByRole('link', { name: /Dec 28/ }).click()
  await press(page, 'Edit')
  await page.getByLabel('What went well?').fill('Slides, finally')
  expect((await stored(page))['2026-12-28']!.well).toBe('Slides')
  await press(page, 'Cancel')
  await expect(page.getByRole('dialog', { name: 'Leave without saving?' })).toBeVisible()
  await press(page, 'Stay')
  await page.goBack()
  await expect(page.getByRole('dialog', { name: 'Leave without saving?' })).toBeVisible()
  await press(page, 'Stay')
  await expect(page.getByLabel('What went well?')).toHaveValue('Slides, finally')
  await press(page, 'Save changes')
  await expect(slip(page)).toContainText('Slides, finally')
  expect((await stored(page))['2026-12-28']!.printed).toBe('2026-12-28T21:00')

  await press(page, 'Delete')
  await expect(page.getByRole('dialog', { name: 'Delete the receipt for Monday, December 28?' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(slip(page)).toBeVisible()
  await press(page, 'Delete')
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText('Deleted the receipt for Monday, December 28')).toBeVisible()
  expect(Object.keys(await stored(page)).sort()).toEqual(['2025-12-24', '2026-11-30'])
})

test('the week shows what the receipts say, and moves by a week', async ({ page }) => {
  await open(page, [day('2026-12-28', { well: 'Slides', mood: 3 }), day('2026-12-29', { mood: 5, missed: 'Dentist', why: 'forgot', things: [{ label: 'Guitar', answer: 'yes' }] }), day('2026-12-20', { mood: 1 })], { path: '/week' })
  await heading(page, 'Dec 28 to Jan 3, 2027')
  await expect(page.getByText('2 receipts')).toBeVisible()
  await expect(page.getByRole('row', { name: /Mood/ }).getByRole('cell')).toHaveText(['3', '5', '', '', '', '', ''])
  await expect(page.getByRole('main')).not.toContainText(/average|streak|better|worse|trend/i)
  await expect(page.getByRole('link', { name: 'Later' })).toHaveCount(0)
  await page.getByRole('link', { name: 'Earlier' }).click()
  await heading(page, 'Dec 21 to Dec 27')
  await expect(page.getByText('No receipts in this week.')).toBeVisible()
  await page.getByRole('link', { name: 'Earlier' }).click()
  await expect(page.getByText('1 receipt', { exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Earlier' })).toHaveCount(0)
})

test('the whole check-in works from the keyboard', async ({ page, isMobile }) => {
  test.skip(isMobile, 'a phone has no Tab key')
  await open(page, [], { things: ['Guitar'] })
  const tabTo = async (name: string) => {
    for (let i = 0; i < 30; i++) {
      await page.keyboard.press('Tab')
      if (await page.evaluate((n) => { const e = document.activeElement as HTMLInputElement; return (e.labels?.[0]?.textContent ?? e.textContent) === n }, name)) return
    }
    throw new Error(`Tab never reached ${name}`)
  }
  await tabTo('Check in')
  await page.keyboard.press('Enter')
  await heading(page, 'How was the day?')
  await tabTo('1')
  await page.keyboard.press('Space')
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('group', { name: 'Mood' }).getByRole('radio', { name: '2' })).toBeChecked()
  await page.keyboard.press('Space')
  await expect(page.getByRole('radio', { checked: true })).toHaveCount(0)
  await page.keyboard.press('Control+Enter')
  await expect(page.getByLabel('What went well?')).toBeFocused()
  await page.keyboard.type('Walk')
  await page.keyboard.press('Control+Enter')
  await expect(page.getByLabel('What got missed?')).toBeFocused()
  await page.keyboard.press('Control+Enter')
  await heading(page, 'Did you get to these?')
  await page.keyboard.press('Control+Enter')
  await expect(page.getByLabel('One thing for tomorrow')).toBeFocused()
  await page.keyboard.type('Call')
  await page.keyboard.press('Enter')
  await expect(slip(page)).toContainText('Walk')
})

for (const scheme of ['light', 'dark'] as const) {
  test(`every screen is sound, ${scheme}`, async ({ page }) => {
    test.setTimeout(120_000)
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
    await page.goto('./')
    await heading(page, /A receipt for/)
    await sound(page, 'welcome')
    const long = 'Supercalifragilisticexpialidocious'.repeat(4)
    await open(page, [day('2026-12-28', { mood: 1, energy: 2, focus: 3, stress: 5, well: `${long}\nWalk`, missed: long, why: 'too-much', tomorrow: long, things: [{ label: 'W'.repeat(40), answer: 'no' }] }), day('2026-12-27', { printed: null, mood: 2 })], { things: ['W'.repeat(40), 'Guitar'], name: 'W'.repeat(30) })
    for (const path of ['/', '/first/1', '/first/2', '/check-in/2026-12-29/1', '/check-in/2026-12-29/2', '/check-in/2026-12-29/3', '/check-in/2026-12-29/4', '/check-in/2026-12-29/5', '/receipt/2026-12-28', '/receipt/2026-12-27', '/edit/2026-12-28', '/receipts', '/week', '/settings']) {
      await page.goto(`./#${path}`)
      await page.waitForTimeout(100)
      expect(new URL(page.url()).hash, path).toBe(`#${path}`)
      await sound(page, path)
    }
    await press(page, 'Delete everything')
    await sound(page, 'delete everything')
  })
}
