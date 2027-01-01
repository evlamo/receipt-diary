import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { day, EVENING, expect, heading, open, press, slip, stored, test } from './help.ts'

const at = (page: Page, when: string) => page.clock.setFixedTime(new Date(when))
const wake = (page: Page) => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
const choose = (page: Page, text: string) => page.getByLabel('Backup file').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(text) })
async function backup(page: Page): Promise<string> {
  const [file] = await Promise.all([page.waitForEvent('download'), press(page, 'Save a backup')])
  expect(file.suggestedFilename()).toBe('receipts-backup-2026-12-29.json')
  return readFileSync(await file.path(), 'utf8')
}

test('just after midnight it is still the evening before, unless the person says otherwise', async ({ page }) => {
  await open(page, [], { at: '2026-12-30T00:20:00-05:00' })
  await heading(page, 'Tuesday, December 29')
  await expect(page.getByRole('link', { name: 'Check in for Wednesday' })).toBeVisible()
  await press(page, 'Check in')
  for (let i = 0; i < 3; i++) { await press(page, 'Skip'); await expect(page.getByText(`${i + 2} of 4`)).toBeVisible() }
  // Stay active across 4:00. A long break on an empty form now goes to Today.
  await at(page, '2026-12-30T03:55:00-05:00')
  await page.getByLabel('One thing for tomorrow').press('ArrowLeft')
  await at(page, '2026-12-30T04:10:00-05:00')
  await press(page, 'Get receipt')
  await expect(slip(page)).toContainText('Tuesday, December 29')
  await expect(slip(page)).toContainText('Dec 30, 4:10 AM')
  expect(Object.keys(await stored(page))).toEqual(['2026-12-29'])
})

test('the new day can be chosen after midnight, and yesterday in the daytime', async ({ page }) => {
  await open(page, [], { at: '2026-12-30T00:20:00-05:00' })
  await page.getByRole('link', { name: 'Check in for Wednesday' }).click()
  await expect(page.getByText('Wednesday, December 30')).toBeVisible()
  await open(page, [], { at: '2026-12-30T09:00:00-05:00' })
  await heading(page, 'Wednesday, December 30')
  await page.getByRole('link', { name: 'Check in for yesterday' }).click()
  await expect(page.getByText('Tuesday, December 29')).toBeVisible()
  await page.goto('./#/check-in/2026-12-20/1')
  await heading(page, 'Wednesday, December 30')
})

test('a page left open overnight moves on to the new day, with last night’s note', async ({ page }) => {
  await open(page, [day('2026-12-29', { tomorrow: 'Call at nine' })])
  await expect(slip(page)).toBeVisible()
  await at(page, '2026-12-30T08:00:00-05:00')
  await wake(page)
  await heading(page, 'Wednesday, December 30')
  await expect(page.getByText('Call at nine')).toBeVisible()
  await expect(slip(page)).toHaveCount(0)
})

test('no streaks, and no count of missed days', async ({ page }) => {
  const count = /streak|in a row|missed a day|missed days|days? ago|days? missed|last receipt|\bgap\b/i
  await open(page, [day('2026-12-20'), day('2026-12-29')])
  for (const path of ['/', '/receipts', '/week', '/settings']) {
    await page.goto(`./#${path}`)
    await expect(page.locator('body')).not.toContainText(count)
    await expect(page.locator('body')).not.toContainText(/yesterday/i)
  }
  // An ordinary evening after a missed one. Yesterday is offered, in the same words as to anyone, and nothing else is said of it.
  await open(page, [day('2026-12-20'), day('2026-12-29')], { at: '2026-12-31T21:00:00-05:00' })
  await expect(page.getByRole('main')).toHaveText('Thursday, December\u00a031Check inCheck in for yesterdayOlder days can’t be added.')
  for (const path of ['/', '/receipts', '/week', '/settings']) {
    await page.goto(`./#${path}`)
    await expect(page.locator('body')).not.toContainText(count)
  }
})

test('what one tab saves shows up in the other', async ({ page, context }) => {
  await open(page, [day('2026-12-29', { well: 'Walk' })])
  const other = await context.newPage()
  await at(other, EVENING)
  await other.goto('./#/edit/2026-12-29')
  await other.getByLabel('What went well?').fill('Walk and lunch')
  await press(other, 'Save changes')
  await expect(slip(page)).toContainText('Walk and lunch')
})

test('two tabs change the same answer: both are shown, and only the picked one is kept', async ({ page, context }) => {
  await open(page, [day('2026-12-29', { well: 'Walk' })], { path: '/edit/2026-12-29' })
  await page.getByLabel('What went well?').fill('Mine')
  const other = await context.newPage()
  await at(other, EVENING)
  await other.goto('./#/edit/2026-12-29')
  await other.getByLabel('What went well?').fill('Theirs')
  await press(other, 'Save changes')
  await expect(slip(other)).toContainText('Theirs')

  await press(page, 'Save changes')
  const ask = page.getByRole('dialog', { name: 'This was changed in another tab' })
  await expect(ask).toContainText('Mine')
  await expect(ask).toContainText('Theirs')
  await page.keyboard.press('Escape')
  await expect(ask).toBeVisible()
  expect((await stored(page))['2026-12-29']!.well).toBe('Theirs')
  await press(page, 'Keep this tab’s')
  await expect.poll(async () => (await stored(page))['2026-12-29']!.well).toBe('Mine')
  await expect(slip(other)).toContainText('Mine')
})

test('a check-in deleted in another tab is not saved again without asking', async ({ page, context }) => {
  await open(page, [day('2026-12-29', { printed: null, well: 'Walk' })], { path: '/check-in/2026-12-29/3' })
  const other = await context.newPage()
  await at(other, EVENING)
  await other.goto('./#/')
  await page.getByLabel('What got missed?').pressSequentially('D')
  await expect.poll(async () => (await stored(page))['2026-12-29']!.missed).toBe('D')
  // This tab hears nothing of it, as when a phone has put it to sleep.
  await other.evaluate(() => { BroadcastChannel.prototype.postMessage = () => {} })
  await press(other, 'Delete')
  await other.getByRole('dialog').getByRole('button', { name: 'Delete' }).click()
  await expect(other.getByRole('button', { name: 'Check in' })).toBeVisible()
  await page.getByLabel('What got missed?').pressSequentially('entist')
  const ask = page.getByRole('dialog', { name: 'This was deleted in another tab' })
  await expect(ask).toBeVisible()
  expect(await stored(page)).toEqual({})
  await press(page, 'Save it again')
  await expect(ask).toHaveCount(0)
  await expect.poll(async () => (await stored(page))['2026-12-29']).toMatchObject({ well: 'Walk', missed: 'Dentist' })
})

test('a page brought back by the back button reads its records again', async ({ page }) => {
  await open(page, [day('2026-12-29', { well: 'Old words' })])
  await expect(slip(page)).toContainText('Old words')
  await page.evaluate(() => new Promise<void>((ok) => {
    BroadcastChannel.prototype.postMessage = () => {}
    const r = indexedDB.open('receipts', 1)
    r.onsuccess = () => {
      const t = r.result.transaction('days', 'readwrite')
      const q = t.objectStore('days').get('2026-12-29')
      q.onsuccess = () => t.objectStore('days').put({ ...q.result, well: 'New words' })
      t.oncomplete = () => { r.result.close(); ok() }
    }
  }))
  await expect(slip(page)).toContainText('Old words')
  await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })))
  await expect(slip(page)).toContainText('New words')
})

test('backup, delete everything, restore', async ({ page }) => {
  const days = [day('2026-12-29', { well: 'Walk ☂️ “fine”', mood: 4 }), day('2026-12-20', { missed: 'Dentist', why: 'forgot' })]
  await open(page, days, { path: '/settings', name: 'Sam', things: ['Guitar'] })
  const before = await stored(page)
  const text = await backup(page)
  await press(page, 'Delete everything')
  await expect(page.getByRole('dialog')).toContainText('2 days and your settings will be gone')
  await page.getByRole('dialog').getByRole('button', { name: 'Delete everything' }).click()
  await heading(page, 'A receipt for your day')
  expect(await stored(page)).toEqual({})

  await expect(page.getByRole('button', { name: 'Restore a backup' })).toBeVisible()
  await choose(page, text)
  await expect(page.getByRole('dialog')).toContainText('2 days will be added.')
  await page.getByRole('dialog').getByRole('button', { name: 'Restore' }).click()
  await expect(page.getByText('Restored 2 days')).toBeVisible()
  expect(await stored(page)).toEqual(Object.fromEntries(days.map(d => [d.day, { ...before[d.day], receiptId: expect.any(String) }])))
  await page.goto('./#/settings')
  await expect(page.getByLabel('Name on the receipt')).toHaveValue('Sam')
})

test('a backup made right after typing has the last words in it', async ({ page }) => {
  await open(page, [day('2026-12-29')], { path: '/settings' })
  await page.getByLabel('Name on the receipt').fill('Sam')
  expect(JSON.parse(await backup(page))).toMatchObject({ app: 'receipts', version: 2, me: { name: 'Sam' }, days: [{ day: '2026-12-29' }] })
})

test('a restore says which days differ, and replaces them only when told to', async ({ page }) => {
  await open(page, [day('2026-12-29', { well: 'In the file' })], { path: '/settings' })
  const text = await backup(page)
  await open(page, [day('2026-12-29', { well: 'Here' }), day('2026-12-28', { well: 'Only here' })], { path: '/settings' })
  await choose(page, text)
  await expect(page.getByRole('dialog')).toContainText('1 day is different here: Tuesday, December 29.')
  await press(page, 'Keep what is here')
  expect((await stored(page))['2026-12-29']!.well).toBe('Here')
  await choose(page, text)
  await press(page, 'Replace with the backup')
  await expect(page.getByText('Restored 1 day')).toBeVisible()
  expect(await stored(page)).toMatchObject({ '2026-12-29': { well: 'In the file' }, '2026-12-28': { well: 'Only here' } })
})

test('a wrong or cut file is refused with a sentence, and changes nothing', async ({ page }) => {
  await open(page, [day('2026-12-29', { well: 'Here' })], { path: '/settings' })
  const text = await backup(page)
  for (const [bad, says] of [['', /isn’t a Receipts backup/], [text.slice(0, -30), /isn’t a Receipts backup/], [text.replace('"version": 2', '"version": 9'), /newer version/], [text.replace('"mood": null', '"mood": 9'), /damaged: 2026-12-29/]] as const) {
    await choose(page, bad)
    await expect(page.getByRole('alert')).toContainText(says)
    await expect(page.getByRole('dialog')).toHaveCount(0)
  }
  expect((await stored(page))['2026-12-29']!.well).toBe('Here')
})

test('it opens and works with the internet off', async ({ page, context }) => {
  await open(page, [day('2026-12-28', { well: 'Walk' })])
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await context.setOffline(true)
  await page.reload()
  await press(page, 'Check in')
  for (let i = 0; i < 3; i++) { await press(page, 'Skip'); await expect(page.getByText(`${i + 2} of 4`)).toBeVisible() }
  await press(page, 'Get receipt')
  await expect(slip(page)).toBeVisible()
  expect(await page.evaluate(async () => { await document.fonts.ready; return document.fonts.check('17px "Share Tech Mono"') })).toBe(true)
  await page.goto('./#/receipts')
  await expect(page.getByRole('link', { name: /Walk/ })).toBeVisible()
  await context.setOffline(false)
})

test('when the browser can’t save, it says so and keeps the words', async ({ page }) => {
  await open(page, [], { path: '/check-in/2026-12-29/2' })
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put
    const w = Object.assign(window, { tries: 0 })
    IDBObjectStore.prototype.put = () => { w.tries++; throw new DOMException('full', 'QuotaExceededError') }
    Object.assign(window, { mend: () => { IDBObjectStore.prototype.put = put } })
  })
  await page.getByLabel('What went well?').fill('Walk')
  await expect(page.getByRole('alert')).toContainText('Not saved.')
  const tries = () => page.evaluate(() => (window as unknown as { tries: number }).tries)
  const before = await tries()
  await press(page, 'Next')
  await expect.poll(tries).toBeGreaterThan(before)
  await expect(page.getByLabel('What went well?')).toHaveValue('Walk')
  await page.evaluate(() => (window as unknown as { mend: () => void }).mend())
  await press(page, 'Try again')
  await expect(page.getByRole('alert')).toHaveCount(0)
  expect((await stored(page))['2026-12-29']!.well).toBe('Walk')
})

test('a very long receipt still makes a whole picture', async ({ page }) => {
  const many = Array.from({ length: 200 }, () => 'a').join('\n')
  await open(page, [day('2026-12-29', { well: many, missed: many })])
  await page.evaluate(() => { Object.defineProperty(navigator, 'canShare', { value: undefined }) })
  const [file] = await Promise.all([page.waitForEvent('download'), press(page, 'Save picture')])
  const png = readFileSync(await file.path())
  expect(png.readUInt32BE(20)).toBeLessThanOrEqual(14_000)
  expect(png.readUInt32BE(20)).toBeGreaterThan(13_000)
})
