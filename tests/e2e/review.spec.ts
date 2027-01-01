import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { day, EVENING, expect, heading, onward, open, press, slip, stored, test } from './help.ts'

const date = '2026-12-29'
const path = `/check-in/${date}/2`
const edit = `/edit/${date}`
const settings = '/settings'
const record = day(date, { well: 'Saved half' })
const box = (p: Page) => p.getByLabel('What went well?')
const dialog = (p: Page) => p.locator('dialog[open]')
async function tab(page: Page, where = '/') {
  const other = await page.context().newPage()
  await other.clock.setFixedTime(new Date(EVENING))
  await other.goto(`./#${where}`)
  await expect(other.locator('main')).toBeVisible()
  return other
}
async function erase(p: Page, what = 'Delete') {
  await press(p, what)
  await dialog(p).locator('.danger').click()
  await expect(dialog(p)).toHaveCount(0)
  await expect.poll(() => stored(p)).toEqual({})
}
const preview = (p: Page, days: ReturnType<typeof day>[]) => p.getByLabel('Backup file').setInputFiles({
  name: 'diary.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ app: 'receipts', version: 2, saved: '2026-12-29T22:00', me: null, days })),
})

test.describe('refused downloads', () => {
  test.use({ acceptDownloads: false })
  test('1. both requests give a file name and ask for a check, including before erasing', async ({ page }) => {
    await open(page, [record])
    for (const name of ['Save picture', 'Save a backup', 'Save a backup first']) {
      if (name === 'Save a backup') await page.goto('./#/settings')
      if (name === 'Save a backup first') await press(page, 'Delete everything')
      const [file] = await Promise.all([page.waitForEvent('download'), press(page, name)])
      expect(await file.failure()).toBeTruthy()
      const scope = name.endsWith('first') ? dialog(page) : page.locator('body')
      await expect.soft(scope).not.toContainText(/Picture saved|Backup saved/)
      await expect.soft(scope).toContainText(file.suggestedFilename(), { timeout: 1000 })
      expect.soft(await scope.innerText()).toMatch(/asked.*browser.*downloads/is)
    }
    await expect(dialog(page)).toContainText(/can’t check.*backup.*open/i)
  })
})

for (const editing of [false, true]) test(`2. live deletion freezes ${editing ? 'Edit' : 'check-in'} until a choice`, async ({ page }) => {
  const before = { ...record, printed: editing ? record.printed : null }
  await open(page, editing ? [before] : [], { path: editing ? edit : path })
  if (!editing) await box(page).fill(before.well)
  await expect.poll(async () => (await stored(page))[date]).toMatchObject(before)
  await erase(await tab(page))
  await page.waitForTimeout(450)
  if (!await dialog(page).count()) {
    await box(page).fill('new words')
    if (editing) await press(page, 'Save changes')
    await page.waitForTimeout(600)
  }
  expect(await stored(page)).toEqual({})
  await expect(dialog(page)).toContainText(before.well)
  await expect(box(page)).toHaveValue(before.well)
  await press(page, 'Save it again')
  await expect.poll(async () => (await stored(page))[date]).toMatchObject(before)
})

test('3. a wipe cannot unmount an unsaved correction', async ({ page }) => {
  await open(page, [record], { path: edit })
  await box(page).fill('DO NOT LOSE')
  await erase(await tab(page, settings), 'Delete everything')
  await expect(dialog(page)).toContainText(/deleted.*DO NOT LOSE/is)
  await expect(box(page)).toHaveValue('DO NOT LOSE')
  expect(await stored(page)).toEqual({})
  await press(page, 'Leave it deleted')
  await heading(page, 'A receipt for your day')
  expect(await stored(page)).toEqual({})
})

test('4. New Year, 45 minutes across four with nothing written', async ({ page }) => {
  await open(page, [], { at: '2027-01-01T03:30:00-05:00' })
  await press(page, 'Check in'); await onward(page)
  await page.clock.setFixedTime(new Date('2027-01-01T04:15:00-05:00'))
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await page.waitForTimeout(200)
  if (await box(page).count()) { await box(page).fill('Friday'); await page.waitForTimeout(600) }
  expect(await stored(page)).toEqual({})
  await heading(page, /Friday, January\s1/)
})

test('5. two answers for Clay on the same day are refused whole', async ({ page }) => {
  const clay = { label: 'Clay', answer: 'yes' } as const
  const days = ['2026-12-30', '2026-12-31'].map(d => day(d, { things: [clay] }))
  await open(page, days, { path: settings })
  const before = await stored(page)
  for (const label of ['Clay', ' Clay ']) {
    await preview(page, [days[0]!, { ...days[1]!, things: [clay, { ...clay, label }] }])
    await expect(page.getByRole('alert')).toContainText(/twice.*Nothing was changed/)
    await expect(dialog(page)).toHaveCount(0)
    expect(await stored(page)).toEqual(before)
  }
})

test('6. every changed day is named before replacement', async ({ page }) => {
  const days = [26, 27, 28, 29, 30, 31].map(n => day(`2026-12-${n}`, { well: 'original' }))
  await open(page, days, { path: settings })
  await preview(page, days.map(d => ({ ...d, well: 'replacement' })))
  for (const d of days) await expect(dialog(page)).toContainText(`December ${d.day.slice(-2)}`)
  await press(page, 'Replace with the backup')
  await expect.poll(async () => Object.values(await stored(page)).map(d => d.well)).toEqual(days.map(() => 'replacement'))
})

test('7. ten thousand lines: warn before export, keep full width and the short answer', async ({ page }) => {
  const long = { well: 'x\n'.repeat(4999) + '🧭', missed: 'y\n'.repeat(4999) + 'OK', tomorrow: 'Final line' }
  // Copied from a box on another page and pasted, as a person would. Typing this much with fill() takes the browser 20 seconds, also in an empty page.
  const notes = await page.context().newPage()
  await notes.setContent('<textarea></textarea>')
  const paste = async (label: string, text: string) => {
    await notes.locator('textarea').evaluate((e: HTMLTextAreaElement, t) => { e.value = t; e.select() }, text)
    await notes.keyboard.press('ControlOrMeta+c')
    await page.getByLabel(label).focus(); await page.keyboard.press('ControlOrMeta+v')
    await expect(page.getByLabel(label)).toHaveValue(text)
  }
  await open(page, [], { path })
  await paste('What went well?', long.well); await onward(page)
  await paste('What got missed?', long.missed); await onward(page)
  await page.getByLabel('One thing for tomorrow').fill(long.tomorrow); await onward(page)
  await expect(slip(page)).toBeVisible()
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'canShare', { value: undefined })
    const w = Object.assign(window, { ink: [] as string[] })
    const real = CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText = function (text, x, y) { w.ink.push(text); real.call(this, text, x, y) }
  })
  await expect.soft(page.getByText(/shorten/i)).toBeInViewport({ timeout: 3000 })
  const [file] = await Promise.all([page.waitForEvent('download'), press(page, 'Save picture')])
  const png = readFileSync(await file.path())
  expect(png.readUInt32BE(16)).toBe(1080)
  expect(png.readUInt32BE(20)).toBeLessThanOrEqual(14_000)
  const ink = await page.evaluate(() => (window as unknown as { ink: string[] }).ink.join(' '))
  expect(ink).toMatch(/shortened/i); expect(ink).toContain('Final line'); expect(ink).toContain('TOTAL')
  await expect(page.getByText(/Asked your browser.*downloads/)).toBeInViewport({ ratio: 1 })
  expect((await stored(page))[date]).toMatchObject(long)
})

test('8. plain restore also checks the preview inside the write', async ({ page }) => {
  const days = [day('2026-12-28'), record]
  await open(page, days, { path: settings })
  await preview(page, [...days, day('2026-12-30')])
  await expect(dialog(page)).toContainText('1 day will be added')
  const other = await tab(page, edit)
  await box(other).fill('New edit'); await press(other, 'Save changes')
  await expect(slip(other)).toContainText('New edit')
  await press(page, 'Restore')
  await expect(dialog(page)).toContainText('Please look again')
  expect(Object.keys(await stored(page))).toEqual(['2026-12-28', date])
  await press(page, 'Keep what is here')
  await expect.poll(() => stored(page)).toMatchObject({ [date]: { well: 'New edit' }, '2026-12-30': {} })
})

test('the other copy disappears while the choice is open', async ({ page }) => {
  await open(page, [record], { path: edit })
  await box(page).fill('My correction')
  const other = await tab(page, edit)
  await box(other).fill('Second correction'); await press(other, 'Save changes')
  await expect(slip(other)).toContainText('Second correction')
  await press(page, 'Save changes')
  await expect(dialog(page)).toContainText('Second correction')
  await erase(other)
  await press(page, 'Keep the other tab’s')
  await expect(dialog(page)).toContainText(/deleted.*My correction/is)
  await press(page, 'Save it again')
  await expect(slip(page)).toContainText('My correction')
})

test('a wipe after the warning stops at a later edit', async ({ page }) => {
  await open(page, [record], { path: settings })
  await press(page, 'Delete everything')
  const other = await tab(page, edit)
  await box(other).fill('Changed after the warning')
  await press(other, 'Save changes')
  await expect(slip(other)).toContainText('Changed after the warning')
  await dialog(page).locator('.danger').click()
  await expect(page.getByText(/Not deleted/)).toBeVisible()
  expect((await stored(page))[date]?.well).toBe('Changed after the warning')
})

test('an unsaved name survives a wipe and cannot go into a backup or bypass its limit', async ({ page }) => {
  await open(page, [record], { path: settings })
  const name = page.getByLabel('Name on the receipt')
  const long = 'Name'.repeat(10)
  await name.fill(long)
  await press(page, 'Save a backup')
  await expect(page.getByText(/Shorten the settings/)).toBeVisible()
  await erase(await tab(page, settings), 'Delete everything')
  await expect(dialog(page)).toContainText(long)
  await press(page, 'Keep editing')
  await expect(name).toHaveValue(long)
  await name.fill('Bird')
  await name.blur()
  await expect(page.getByRole('button', { name: 'Save a backup' })).toBeEnabled()
  await page.reload()
  await expect(name).toHaveValue('Bird')
  expect(await stored(page)).toEqual({})
})

test('without tab messages, wiping before the first write still asks', async ({ page }) => {
  await open(page, [], { path })
  const other = await tab(page, settings)
  await other.evaluate(() => { BroadcastChannel.prototype.postMessage = () => {} })
  await erase(other, 'Delete everything')
  await box(page).fill('First words')
  await expect(dialog(page)).toContainText('First words')
  expect(await stored(page)).toEqual({})
  await press(page, 'Save it again')
  await expect.poll(async () => (await stored(page))[date]?.well).toBe('First words')
})

test('a failure clearing settings rolls back the days too', async ({ page }) => {
  await open(page, [record], { path: settings, name: 'Finch' })
  await press(page, 'Delete everything')
  await page.evaluate(() => {
    const real = IDBObjectStore.prototype.clear
    IDBObjectStore.prototype.clear = function () {
      if (this.name === 'me') throw new DOMException('Stopped', 'AbortError')
      return real.call(this)
    }
  })
  await dialog(page).locator('.danger').click()
  await expect(page.getByText(/Couldn’t confirm the deletion/)).toBeVisible()
  expect(await stored(page)).toEqual({ [date]: record })
  await page.reload()
  await expect(page.getByLabel('Name on the receipt')).toHaveValue('Finch')
})

test('a failed second put rolls back the first day as well', async ({ page }) => {
  await open(page, [record], { path: settings })
  await preview(page, [day('2026-12-27'), day('2026-12-28')])
  await page.evaluate(() => {
    const real = IDBObjectStore.prototype.put
    let count = 0
    IDBObjectStore.prototype.put = function (item) {
      if (++count === 2) throw new DOMException('Full', 'QuotaExceededError')
      return real.call(this, item)
    }
  })
  await press(page, 'Restore')
  await expect(page.getByRole('alert')).toContainText('Nothing was changed')
  expect(await stored(page)).toEqual({ [date]: record })
})

test('9. Continue reopens the partial answer, then remembers a move without typing', async ({ page }) => {
  await open(page, [], { path })
  await box(page).fill('first half 🛶')
  await expect.poll(async () => (await stored(page))[date]?.well).toBe('first half 🛶')
  const other = await tab(page)
  await page.close()
  await press(other, 'Continue')
  await expect(box(other)).toHaveValue('first half 🛶')
  await onward(other); await heading(other, 'What got missed?')
  await other.goto('./#/'); await other.reload(); await press(other, 'Continue')
  await heading(other, 'What got missed?')
})
