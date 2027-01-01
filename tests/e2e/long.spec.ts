import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { LIMITS } from '../../src/rules/record.ts'
import { day, expect, heading, onward, open, press, slip, sound, stored, test } from './help.ts'

/** Puts text in the way a paste or a dictation does: all of it at once, under whatever limit the box itself has. */
const pour = async (page: Page, label: string, text: string) => { await page.getByLabel(label, { exact: true }).focus(); await page.keyboard.insertText(text) }
const flat = (s: string | null) => (s ?? '').replace(/\s+/g, ' ')
const DAY = '2026-12-29'
const spoken = `${'Today was slow and good, and I want to keep all of it. '.repeat(60)}And she is coming in January.`

test('a long answer is kept to its last word: box, receipt, picture, Week, Edit, backup and restore', async ({ page }) => {
  await open(page, [], { path: `/check-in/${DAY}/2` })
  await pour(page, 'What went well?', spoken)
  await expect(page.getByLabel('What went well?')).toHaveValue(spoken)
  for (let i = 0; i < 2; i++) { await onward(page); await expect(page.getByText(`${i + 3} of 4`)).toBeVisible() }
  await onward(page)
  await expect(slip(page)).toContainText(flat(spoken))
  expect((await stored(page))[DAY]!.well).toBe(spoken)

  await page.evaluate(() => { Object.defineProperty(navigator, 'canShare', { value: undefined }) })
  const [png] = await Promise.all([page.waitForEvent('download'), press(page, 'Save picture')])
  // Over a hundred lines of 66 pixels each. Cut at 400 characters it was about 2,300 pixels tall.
  expect(readFileSync(await png.path()).readUInt32BE(20)).toBeGreaterThan(7000)

  await press(page, 'Edit')
  await expect(page.getByLabel('What went well?')).toHaveValue(spoken)
  await page.goto('./#/week')
  await expect(page.getByRole('main')).toContainText(flat(spoken))
  await page.goto('./#/settings')
  const before = await stored(page)
  const [file] = await Promise.all([page.waitForEvent('download'), press(page, 'Save a backup')])
  await open(page, [day(DAY, { well: 'Another' })], { path: '/settings' })
  await page.getByLabel('Backup file').setInputFiles(await file.path())
  await press(page, 'Replace with the backup')
  await expect(page.getByText('Restored 1 day')).toBeVisible()
  const after = await stored(page)
  expect(after[DAY]!.receiptId).not.toBe(before[DAY]!.receiptId)
  expect(after).toEqual({ [DAY]: { ...before[DAY], receiptId: expect.any(String) } })
})

test('an answer past the limit stays whole, says by how much, and is not printed until it is shorter', async ({ page }) => {
  const over = `${'x'.repeat(LIMITS.long - 4)} the end`
  await open(page, [], { path: `/check-in/${DAY}/2` })
  await pour(page, 'What went well?', over)
  await expect(page.getByLabel('What went well?')).toHaveValue(over)
  await expect(page.getByText('4 characters too many', { exact: false })).toBeVisible()
  await sound(page, 'too long')
  await onward(page)
  await expect(page.getByText('2 of 4')).toBeVisible()
  // Nothing is lost by a reload, and going on later comes back to it first.
  await expect.poll(async () => (await stored(page))[DAY]?.well).toBe(over)
  await page.reload()
  await expect(page.getByLabel('What went well?')).toHaveValue(over)
  await press(page, 'Back')
  await page.goto('./#/')
  await press(page, 'Continue')
  await heading(page, 'What went well?')
  // The address of the last question is no way around it.
  await page.goto(`./#/check-in/${DAY}/4`)
  await onward(page)
  await heading(page, 'What went well?')
  expect((await stored(page))[DAY]!.printed).toBeNull()
  await page.getByLabel('What went well?').fill(over.slice(0, LIMITS.long))
  await expect(page.getByText('too many', { exact: false })).toHaveCount(0)
  for (const n of [3, 4]) { await onward(page); await expect(page.getByText(`${n} of 4`)).toBeVisible() }
  await onward(page)
  await expect(slip(page)).toBeVisible()
})

test('a backup of an unfinished answer that is too long still restores whole', async ({ page }) => {
  const over = 'y'.repeat(LIMITS.long + 50)
  await open(page, [day(DAY, { printed: null, missed: over })], { path: '/settings' })
  const [file] = await Promise.all([page.waitForEvent('download'), press(page, 'Save a backup')])
  await open(page, [day(DAY, { missed: 'Another' })], { path: '/settings' })
  await page.getByLabel('Backup file').setInputFiles(await file.path())
  await press(page, 'Replace with the backup')
  await expect(page.getByText('Restored 1 day')).toBeVisible()
  expect((await stored(page))[DAY]!.missed).toBe(over)
})

test('the short boxes never cut anything either', async ({ page }) => {
  await open(page, [], { path: '/first/1' })
  await pour(page, 'Name', 'n'.repeat(LIMITS.name + 5))
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('n'.repeat(LIMITS.name + 5))
  await expect(page.getByText('5 characters too many', { exact: false })).toBeVisible()
  await onward(page)
  await heading(page, 'What name goes on the receipt?')
  await page.getByLabel('Name', { exact: true }).fill('Sam')
  await onward(page)
  await pour(page, 'Thing 2', 't'.repeat(LIMITS.thing + 1))
  await expect(page.getByLabel('Thing 2')).toHaveValue('t'.repeat(LIMITS.thing + 1))
  await expect(page.getByText('1 character too many', { exact: false })).toBeVisible()
  await onward(page)
  await heading(page, 'What should it ask you about each night?')
  await page.getByLabel('Thing 2').fill('Guitar')
  await onward(page)
  await expect(page.getByRole('button', { name: 'Check in' })).toBeVisible()

  await page.goto(`./#/check-in/${DAY}/5`)
  await pour(page, 'One thing for tomorrow', 'z'.repeat(LIMITS.short + 9))
  await expect(page.getByLabel('One thing for tomorrow')).toHaveValue('z'.repeat(LIMITS.short + 9))
  await expect(page.getByText('9 characters too many', { exact: false })).toBeVisible()
  await onward(page)
  await heading(page, 'One thing for tomorrow')
  expect((await stored(page))[DAY]?.printed ?? null).toBeNull()
})

test('in Settings and in Edit, a text that is too long is not saved, and leaving asks first', async ({ page }) => {
  await open(page, [day(DAY, { well: 'Walk', tomorrow: 'Call' })], { path: '/settings', name: 'Sam' })
  const name = page.getByLabel('Name on the receipt')
  await name.fill('')
  await pour(page, 'Name on the receipt', 'n'.repeat(LIMITS.name + 5))
  await expect(name).toHaveValue('n'.repeat(LIMITS.name + 5))
  await expect(page.getByText('5 characters too many', { exact: false })).toBeVisible()
  await page.getByRole('link', { name: 'Today' }).click()
  await press(page, 'Stay')
  await expect(name).toHaveValue('n'.repeat(LIMITS.name + 5))
  await name.fill('Alex')
  await page.getByRole('link', { name: 'Today' }).click()
  await expect(slip(page)).toContainText('Alex')

  await press(page, 'Edit')
  await page.getByLabel('One thing for tomorrow').fill('')
  await pour(page, 'One thing for tomorrow', 'z'.repeat(LIMITS.short + 2))
  await expect(page.getByLabel('One thing for tomorrow')).toHaveValue('z'.repeat(LIMITS.short + 2))
  await onward(page)
  await expect(page.getByText('2 characters too many', { exact: false })).toBeVisible()
  await heading(page, /^Edit/)
  expect((await stored(page))[DAY]!.tomorrow).toBe('Call')
})

test('steady typing is saved while it goes on, not only at the first pause', async ({ page }) => {
  await open(page, [], { path: `/check-in/${DAY}/2` })
  await page.evaluate(() => {
    const box = document.querySelector('textarea')!
    const put = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!
    let n = 0
    setInterval(() => { put.call(box, `letters ${++n}`); box.dispatchEvent(new Event('input', { bubbles: true })) }, 100)
  })
  await expect.poll(async () => (await stored(page))[DAY]?.well ?? '', { timeout: 6000 }).toMatch(/^letters/)
})
