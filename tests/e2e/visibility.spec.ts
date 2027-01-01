import { day, expect, heading, onward, open, press, slip, stored, test } from './help.ts'

const date = '2026-12-29'
const tomorrow = '2026-12-30'

for (const written of [false, true]) test(`a reload across four after only fifteen minutes, ${written ? 'with answers' : 'empty'}`, async ({ page }) => {
  await open(page, [], { at: '2026-12-30T03:55:00-05:00' })
  await press(page, 'Check in')
  await onward(page)
  if (written) {
    await page.getByLabel('What went well?').fill('Tuesday words')
    await onward(page)
    await heading(page, 'What got missed?')
  }
  await page.clock.setFixedTime(new Date('2026-12-30T04:10:00-05:00'))
  await page.reload()
  if (written) {
    await expect(page.getByRole('dialog', { name: 'Which day is this check-in for?' })).toBeVisible()
    // Somebody may still be typing. A space must not pick a day.
    await page.keyboard.press('Space')
    await page.keyboard.press('Enter')
    await expect(page.getByRole('dialog', { name: 'Which day is this check-in for?' })).toBeVisible()
    expect(await stored(page)).toEqual({ [date]: expect.objectContaining({ well: 'Tuesday words' }) })
  } else {
    await heading(page, 'Wednesday, December 30')
    expect(await stored(page)).toEqual({})
  }
})

test('Check in reads the clock even before Today gets its next minute tick', async ({ page }) => {
  await open(page, [], { at: '2026-12-30T03:59:55-05:00' })
  await heading(page, 'Tuesday, December 29')
  await page.clock.setFixedTime(new Date('2026-12-30T04:00:00-05:00'))
  await press(page, 'Check in')
  await heading(page, 'How was the day?')
  await expect(page.locator('.where span').first()).toHaveText('Wednesday, December 30')
  await expect(page.locator('.where')).toBeInViewport({ ratio: 1 })
  await onward(page)
  await page.getByLabel('What went well?').fill('Wednesday words')
  await onward(page)
  await heading(page, 'What got missed?')
  expect(await stored(page)).toEqual({ [tomorrow]: expect.objectContaining({ well: 'Wednesday words' }) })
})

test('a new day already started before four offers Continue instead of starting over', async ({ page }) => {
  const draft = day(tomorrow, { printed: null, well: 'Already here', question: 'well' })
  await open(page, [draft], { at: '2026-12-30T03:59:55-05:00' })
  await page.clock.setFixedTime(new Date('2026-12-30T04:00:00-05:00'))
  await press(page, 'Check in')
  await heading(page, 'Wednesday, December 30')
  await press(page, 'Continue')
  await expect(page.getByLabel('What went well?')).toHaveValue(draft.well)
  expect(await stored(page)).toEqual({ [tomorrow]: draft })
})

for (const long of [false, true]) test(`both tab choices are in view before scrolling with ${long ? 'long' : 'short'} answers`, async ({ page, context }) => {
  const path = `/edit/${date}`
  const words = long ? 'Some words on a line.\n'.repeat(400) : ''
  await open(page, [day(date)], { path })
  await page.getByLabel('What went well?').fill(`${words}First ending`)
  const other = await context.newPage()
  await other.goto(`./#${path}`)
  await other.getByLabel('What went well?').fill(`${words}Second ending`)
  await press(other, 'Save changes')
  await expect(slip(other)).toContainText('Second ending')
  await press(page, 'Save changes')
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('First ending')
  await expect(dialog).toContainText('Second ending')
  const overflow = await dialog.locator('.preview').evaluateAll(els => els.some(e => e.scrollHeight > e.clientHeight))
  await expect.poll(async () => (await dialog.innerText()).includes('Scroll each receipt to compare')).toBe(overflow)
  for (const title of ['This tab', 'The other tab']) {
    await expect(dialog.getByRole('heading', { name: title, exact: true })).toBeInViewport({ ratio: 1 })
  }
  for (const name of ['Keep this tab’s', 'Keep the other tab’s']) {
    await expect(dialog.getByRole('button', { name })).toBeInViewport({ ratio: 1 })
  }
  if (long) {
    for (const ending of ['First ending', 'Second ending']) {
      const line = dialog.getByText(ending, { exact: true })
      await line.scrollIntoViewIfNeeded()
      await expect(line).toBeInViewport({ ratio: 1 })
    }
  }
  await press(page, 'Keep the other tab’s')
  await expect(page.getByLabel('What went well?')).toHaveValue(`${words}Second ending`)
})

for (const [step, label] of [[2, 'What went well?'], [3, 'What got missed?']] as const) {
  test(`${label} scrolls inside the box and keeps the warning and Next in view`, async ({ page }) => {
    await open(page, [], { path: `/check-in/${date}/${step}` })
    const box = page.getByLabel(label)
    const text = 'A very long answer.\n'.repeat(1000) + 'Last line'
    await box.fill(text)
    await expect(box).toHaveValue(text)
    await expect(page.getByText(/characters too many/)).toBeInViewport({ ratio: 1 })
    await expect(page.getByRole('button', { name: 'Next' })).toBeInViewport({ ratio: 1 })
    expect(await box.evaluate(e => e.scrollHeight > e.clientHeight)).toBe(true)
    // The end of a paste should still be visible when the reasons appear.
    expect(await box.evaluate(e => e.scrollHeight - e.clientHeight - e.scrollTop)).toBeLessThan(20)
    await box.blur()
    await expect.poll(async () => (await stored(page))[date]?.[step === 2 ? 'well' : 'missed'] === text).toBe(true)
  })
}

test('Keep this tab’s keeps every answer it shows', async ({ page, context }) => {
  const path = `/edit/${date}`
  await open(page, [day(date, { well: 'old', missed: 'Expense report' })], { path })
  await page.getByLabel('What went well?').fill('This well')
  const other = await context.newPage()
  await other.goto(`./#${path}`)
  await other.getByLabel('What went well?').fill('Other well')
  await other.getByLabel('What got missed?').fill('Other missed')
  await press(other, 'Save changes')
  await expect(slip(other)).toContainText('Other missed')
  await press(page, 'Save changes')
  await expect(page.getByRole('dialog')).toContainText('The other one will be deleted.')
  await press(page, 'Keep this tab’s')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(slip(page)).toContainText('Expense report')
  expect((await stored(page))[date]).toMatchObject({ well: 'This well', missed: 'Expense report' })
})

test('a second save in the other tab is shown before the pick counts', async ({ page, context }) => {
  const path = `/edit/${date}`
  await open(page, [day(date, { well: 'old', missed: 'Expense report' })], { path })
  await page.getByLabel('What went well?').fill('This well')
  const other = await context.newPage()
  await other.goto(`./#${path}`)
  await other.getByLabel('What went well?').fill('Other well')
  await press(other, 'Save changes')
  await expect(slip(other)).toContainText('Other well')
  await press(page, 'Save changes')
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByText('Expense report')).toHaveCount(2)
  await other.goto(`./#${path}`)
  await other.getByLabel('What got missed?').fill('')
  await press(other, 'Save changes')
  await expect.poll(async () => (await stored(other))[date]?.missed).toBe('')
  await press(page, 'Keep this tab’s')
  await expect(dialog.getByText('Expense report')).toHaveCount(1)
  expect((await stored(page))[date]).toMatchObject({ well: 'Other well', missed: '' })
  await press(page, 'Keep this tab’s')
  await expect(dialog).toHaveCount(0)
  expect((await stored(page))[date]).toMatchObject({ well: 'This well', missed: 'Expense report' })
})

for (const path of [`/edit/${date}`, '/settings']) test(`two equal versions are no reason to skip the last look, ${path}`, async ({ page, context }) => {
  const settings = path === '/settings'
  const first = settings ? 'Name on the receipt' : 'What went well?'
  await open(page, [day(date, { well: 'old', missed: 'Expense report' })], { path, name: 'Sam', things: ['Guitar'] })
  const other = await context.newPage()
  await other.goto(`./#${path}`)
  // Written straight to the storage, as by a tab whose message got lost.
  const store = (well: string, kept: boolean) => other.evaluate(([settings, well, kept, date]) => new Promise<void>((done, fail) => {
    const o = indexedDB.open('receipts')
    o.onerror = fail
    o.onsuccess = () => {
      const t = o.result.transaction(['days', 'me'], 'readwrite')
      const s = t.objectStore(settings ? 'me' : 'days')
      const r = s.get(settings ? 'me' : date as string)
      r.onsuccess = () => s.put(settings ? { ...r.result, name: well, things: [kept ? 'Guitar' : '', '', ''] } : { ...r.result, well, missed: kept ? 'Expense report' : '' })
      t.oncomplete = () => { o.result.close(); done() }
    }
  }), [settings, well, kept, date] as const)
  const words = settings ? 'Guitar' : 'Expense report'
  const dialog = page.getByRole('dialog')
  await store('Other', true)
  await page.getByLabel(first).fill('Mine')
  if (!settings) await press(page, 'Save changes')
  await expect(dialog.getByText(words)).toHaveCount(2)
  await store('Mine', true)
  await press(page, 'Keep this tab’s')
  await expect(dialog).toHaveCount(0)
  if (!settings) await press(page, 'Edit')
  await store('Other again', true)
  await page.getByLabel(first).fill('Mine again')
  if (!settings) await press(page, 'Save changes')
  await expect(dialog.getByText(words)).toHaveCount(2)
  await store('Mine again', false)
  await press(page, 'Keep this tab’s')
  await expect(dialog.getByText(words)).toHaveCount(1)
  await press(page, 'Keep this tab’s')
  await expect(dialog).toHaveCount(0)
  if (settings) { await page.reload(); await expect(page.getByLabel('Thing 1')).toHaveValue('Guitar') }
  else expect((await stored(page))[date]).toMatchObject({ well: 'Mine again', missed: 'Expense report' })
})

test('a day that got too old while the page was open is not swapped for another one in silence', async ({ page }) => {
  await open(page, [], { at: '2026-12-29T23:59:00-05:00' })
  await expect(page.getByRole('link', { name: 'Check in for yesterday' })).toBeVisible()
  await page.clock.setFixedTime(new Date('2026-12-30T00:01:00-05:00'))
  await page.getByRole('link', { name: 'Check in for yesterday' }).click()
  await expect(page.getByText('That day can no longer be added. This page now shows the days that can.')).toBeVisible()
  await heading(page, 'Tuesday, December 29')
  await expect(page.getByRole('link', { name: 'Check in for Wednesday' })).toBeVisible()
  expect(await stored(page)).toEqual({})
})

for (const at of ['2026-12-30T00:01:00-05:00', '2026-12-30T10:00:00-05:00']) test(`Continue on a page left open opens the check-in it named, at ${at.slice(11, 16)}`, async ({ page }) => {
  const draft = day('2026-12-28', { printed: null, well: 'Monday words', question: 'well' })
  await open(page, [draft], { at: '2026-12-29T22:00:00-05:00' })
  await expect(page.getByRole('link', { name: 'Continue yesterday' })).toBeVisible()
  await page.clock.setFixedTime(new Date(at))
  await page.getByRole('link', { name: 'Continue yesterday' }).click()
  await expect(page.locator('.where span').first()).toHaveText('Monday, December 28')
  await expect(page.getByLabel('What went well?')).toHaveValue('Monday words')
  expect(await stored(page)).toEqual({ '2026-12-28': draft })
})

test('a check-in that became a receipt in the other tab is shown before the pick counts', async ({ page, context }) => {
  const draft = day(date, { printed: null, well: 'old', question: 'well' })
  await open(page, [draft], { path: `/check-in/${date}/2` })
  const other = await context.newPage()
  await other.goto('./')
  // Written straight to the storage, as by a tab whose message got lost.
  const store = (record: unknown) => other.evaluate((record) => new Promise<void>((done, fail) => {
    const o = indexedDB.open('receipts')
    o.onerror = fail
    o.onsuccess = () => {
      const t = o.result.transaction('days', 'readwrite')
      t.objectStore('days').put(record)
      t.oncomplete = () => { o.result.close(); done() }
    }
  }), record)
  const theirs = { ...draft, well: 'Other well' }
  const printed = `${date}T21:41`
  await store(theirs)
  await page.getByLabel('What went well?').fill('This well')
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('Other well')
  await expect(dialog).not.toContainText('9:41 PM')
  await store({ ...theirs, printed })
  await press(page, 'Keep this tab’s')
  await expect(dialog).toContainText('9:41 PM')
  expect((await stored(page))[date]).toMatchObject({ well: 'Other well', printed })
  await press(page, 'Keep this tab’s')
  await expect(dialog).toHaveCount(0)
  expect((await stored(page))[date]).toMatchObject({ well: 'This well', printed })
})

test('a page left open overnight starts yesterday, not the day before it', async ({ page }) => {
  await open(page, [], { at: '2026-12-29T22:00:00-05:00' })
  await expect(page.getByRole('link', { name: 'Check in for yesterday' })).toBeVisible()
  await page.clock.setFixedTime(new Date('2026-12-30T10:00:00-05:00'))
  await page.getByRole('link', { name: 'Check in for yesterday' }).click()
  await heading(page, 'How was the day?')
  await expect(page.locator('.where span').first()).toHaveText('Tuesday, December 29')
})
