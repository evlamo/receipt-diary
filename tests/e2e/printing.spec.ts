import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { day, EVENING, expect, heading, open, press, slip, store, stored, test } from './help.ts'

const date = '2026-12-29', tomorrow = 'One thing for tomorrow'
const draft = day(date, { printed: null, well: 'April walk', question: 'missed' })
const long = 'z'.repeat(147)
async function second(page: Page, step: number) {
  const b = await page.context().newPage()
  await b.clock.setFixedTime(new Date(EVENING))
  await b.goto(`./#/check-in/${date}/${step}`)
  await expect(b.locator('form.ask')).toBeVisible()
  return b
}

// Hold a real write transaction open with reads until the test releases it.
async function printSlowly(page: Page) {
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (record) {
      const result = put.call(this, record)
      if (record.printed) {
        document.body.dataset.busy = 'yes'
        const read = () => { if (document.body.dataset.busy) this.get(record.day).onsuccess = read }
        read()
      }
      return result
    }
  })
  await press(page, 'Get receipt')
  await page.waitForFunction(() => document.body.dataset.busy)
  return () => page.evaluate(() => { delete document.body.dataset.busy })
}

test('Back saves a bookmark while a second tab prints, without taking the next word', async ({ page }) => {
  await open(page, [draft], { path: `/check-in/${date}/3` })
  const b = await second(page, 4)
  const release = await printSlowly(b)
  const box = page.getByLabel('What went well?')
  try {
    await press(page, 'Back')
    await box.fill('April walk with')
  } finally { await release() }
  await page.keyboard.type(' a friend', { delay: 60 })
  await expect(page.getByRole('dialog')).toContainText('April walk with a friend')
  await expect(box).toHaveValue('April walk with a friend')
  await expect(slip(b)).toContainText('April walk')
  expect((await stored(b))[date]?.well).toBe('April walk')
  await press(page, 'Keep this tab’s')
  await expect(slip(b)).toContainText('April walk with a friend')
})

test('missed messages and a second print in the same minute', async ({ page, context }) => {
  await context.addInitScript(() => Object.defineProperty(window, 'BroadcastChannel', { value: undefined }))
  await open(page, [], { path: `/check-in/${date}/4` })
  await press(page, 'Get receipt')
  await press(page, 'Edit')
  await page.getByLabel('What went well?').fill('First')
  const b = await context.newPage()
  await b.clock.setFixedTime(new Date(EVENING))
  await b.goto('./')
  await press(b, 'Delete')
  await b.locator('dialog .danger').click()
  await press(b, 'Check in')
  await press(b, 'Skip'); await press(b, 'Skip')
  await b.getByLabel('What got missed?').fill('Second')
  await press(b, 'Next'); await press(b, 'Get receipt')
  await expect(slip(b)).toContainText('Second')
  await press(page, 'Save changes')
  await expect(page.getByRole('dialog')).toContainText('Second')
  expect((await stored(page))[date]).toMatchObject({ well: '', missed: 'Second', printed: `${date}T21:41` })
})

test('a long draft picked over a receipt needs shortening before it can replace it', async ({ page, context }) => {
  await context.addInitScript(() => Object.defineProperty(window, 'BroadcastChannel', { value: undefined }))
  await open(page, [draft], { path: `/check-in/${date}/4` })
  const b = await second(page, 4)
  await press(b, 'Get receipt')
  await expect(slip(b)).toBeVisible()
  await page.getByLabel(tomorrow).fill(long)
  await press(page, 'Keep this tab’s')
  await expect(page.getByLabel(tomorrow)).toHaveValue(long)
  await expect(page.getByText(/7 characters too many/)).toBeVisible()
  expect((await stored(b))[date]?.tomorrow).toBe('')
  await page.getByLabel(tomorrow).fill('Short')
  await press(page, 'Get receipt')
  await expect(slip(page)).toContainText('Short')
  await b.reload()
  await expect(slip(b)).toContainText('Short')
})

test('a missed long answer in another box takes the printer back to that question', async ({ page, context }) => {
  await context.addInitScript(() => Object.defineProperty(window, 'BroadcastChannel', { value: undefined }))
  await open(page, [draft], { path: `/check-in/${date}/4` })
  const b = await second(page, 3)
  const text = 'a'.repeat(10001)
  await b.getByLabel('What got missed?').fill(text)
  await expect.poll(async () => (await stored(b))[date]?.missed.length).toBe(text.length)
  await press(page, 'Get receipt')
  await expect(page.getByLabel('What got missed?')).toHaveValue(text)
  await expect(page.getByText(/1 character too many/)).toBeVisible()
  expect((await stored(page))[date]).toMatchObject({ missed: text, printed: null })
})

test('typing during a slow print leaves the long answer available to correct', async ({ page }) => {
  await open(page, [draft], { path: `/check-in/${date}/4` })
  const release = await printSlowly(page)
  try { await page.getByLabel(tomorrow).fill(long) } finally { await release() }
  await expect(page.getByRole('dialog')).toContainText(tomorrow, { ignoreCase: true })
  await expect(page.getByRole('dialog')).not.toContainText('another tab')
  await expect(page.getByRole('button', { name: 'Keep the saved receipt' })).toBeInViewport({ ratio: 1 })
  await press(page, 'Keep this tab’s')
  await expect(page.getByLabel(tomorrow)).toHaveValue(long)
  expect((await stored(page))[date]?.tomorrow).toBe('')
})

for (const text of ['', long]) test(`retry a failed print with ${text.length} new characters`, async ({ page }) => {
  await open(page, [draft], { path: `/check-in/${date}/4` })
  await page.evaluate(() => {
    const tx = IDBDatabase.prototype.transaction
    IDBDatabase.prototype.transaction = function (...args) {
      if (args[1] === 'readwrite' && !document.body.dataset.ready) throw new DOMException('full', 'QuotaExceededError')
      return tx.apply(this, args)
    }
  })
  await press(page, 'Get receipt')
  await expect(page.getByText('Not saved.')).toBeVisible()
  if (text) await page.getByLabel(tomorrow).fill(text)
  await page.evaluate(() => { document.body.dataset.ready = 'yes' })
  await press(page, 'Try again')
  if (text) {
    await expect.poll(async () => (await stored(page))[date]?.tomorrow).toBe(text)
    expect((await stored(page))[date]?.printed).toBeNull()
    await expect(page.getByLabel(tomorrow)).toHaveValue(text)
  } else {
    await expect(slip(page)).toBeVisible()
    await expect(page.locator('.toast')).not.toContainText('already has')
  }
})

test('opening a check-in address after a missed restore checks storage before redirecting', async ({ page, context }) => {
  await open(page, [day(date)])
  const b = await context.newPage()
  await b.goto('./')
  await store(b, draft)
  await page.goto(`./#/check-in/${date}/3`)
  await heading(page, 'What got missed?')
  await page.reload()
  await expect(page.getByLabel('What got missed?')).toBeVisible()
  // The second tab cached the receipt before the write. Reload straight after the address change.
  if (b.viewportSize()?.width === 1280) await b.setViewportSize({ width: 1280, height: 860 })
  await b.bringToFront()
  await b.clock.setFixedTime(new Date(EVENING))
  await b.goto(`./#/check-in/${date}/3`)
  await b.reload()
  await expect(b.getByLabel('What got missed?')).toBeVisible()
})

for (const [at, goOn, start] of [['03:59', 'Wednesday', 'Tuesday'], ['04:00', 'Tuesday', 'Wednesday']] as const) {
  test(`the day guide and the two choices at ${at}`, async ({ page, context }) => {
    const d = goOn === 'Tuesday' ? date : '2026-12-30'
    const moment = `2026-12-30T${at}:00-05:00`
    await open(page, [{ ...draft, day: d }], { at: moment })
    const b = await context.newPage()
    await b.clock.setFixedTime(new Date(moment))
    await b.goto(`./#/check-in/${d}/3`)
    await expect(b.getByRole('button', { name: `Go on with ${goOn}` })).toBeVisible()
    await expect(b.getByRole('button', { name: `Start ${start}` })).toBeVisible()
    await b.getByRole('button', { name: `Start ${start}` }).click()
    expect((await stored(page))[d]?.well).toBe(draft.well)
    expect(readFileSync('docs/troubleshooting.md', 'utf8')).toContain('earlier or later')
  })
}

test('when the copies converge, the other button keeps the words shown under it', async ({ page, context }) => {
  await open(page, [day(date)], { path: `/edit/${date}` })
  const b = await context.newPage()
  await b.goto('./')
  await page.getByLabel('What went well?').fill('Here')
  await store(b, day(date, { well: 'There' }))
  await press(page, 'Save changes')
  await expect(page.getByRole('dialog')).toContainText('There')
  await store(b, day(date, { well: 'Here' }))
  await press(page, 'Keep the other tab’s')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByLabel('What went well?')).toHaveValue('There')
  expect((await stored(b))[date]?.well).toBe('There')
})

test('an old long answer stays intact when another answer is edited', async ({ page }) => {
  await open(page, [day(date, { tomorrow: long })], { path: `/edit/${date}` })
  await expect(page.getByText(/leave it as it is/)).toBeVisible()
  await page.getByLabel('What went well?').fill('Short walk')
  await press(page, 'Save changes')
  await expect(slip(page)).toContainText('Short walk')
  expect((await stored(page))[date]).toMatchObject({ tomorrow: long, well: 'Short walk' })
  await press(page, 'Edit')
  await page.getByLabel(tomorrow).fill(long + 'x')
  await press(page, 'Save changes')
  await expect(page.getByText(/8 characters too many/)).toBeVisible()
  expect((await stored(page))[date]?.tomorrow).toBe(long)
})
