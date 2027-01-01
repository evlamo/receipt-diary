import type { Page } from '@playwright/test'
import { contrast, day, EVENING, expect, heading, onward, open, press, slip, sound, stored, test } from './help.ts'

const at = (page: Page, when: string) => page.clock.setFixedTime(new Date(when))
const wake = (page: Page) => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
const NEXT_EVENING = '2026-12-30T22:00:00-05:00'
const question = (page: Page) => page.getByRole('dialog', { name: 'Which day is this check-in for?' })

/** Starts Tuesday's check-in and writes something, then the page is left as it is. */
async function leftOpen(page: Page) {
  await open(page)
  await press(page, 'Check in')
  await onward(page)
  await page.getByLabel('What went well?').fill('Tuesday words')
}

test('a check-in left open overnight asks for the day before more is added', async ({ page }) => {
  await leftOpen(page)
  await at(page, NEXT_EVENING)
  await wake(page)
  await expect(question(page)).toBeVisible()
  await expect(question(page)).toContainText('Tuesday, December 29')
  await sound(page, 'which day')
  // It has to be answered: Escape does not get past it, not even twice.
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await expect(question(page)).toBeVisible()
  await press(page, 'Start Wednesday, December 30')
  await expect(page.getByText('Wednesday, December 30')).toBeVisible()
  await heading(page, 'How was the day?')
  await onward(page)
  await expect(page.getByLabel('What went well?')).toHaveValue('')
  await page.getByLabel('What went well?').fill('Wednesday words')
  for (const n of [3, 4]) { await onward(page); await expect(page.getByText(`${n} of 4`)).toBeVisible() }
  await onward(page)
  await expect(slip(page)).toContainText('Wednesday words')
  expect(await stored(page)).toMatchObject({ '2026-12-29': { well: 'Tuesday words', printed: null }, '2026-12-30': { well: 'Wednesday words' } })
})

test('the old day can be finished, and it is asked once', async ({ page }) => {
  await leftOpen(page)
  await at(page, NEXT_EVENING)
  await wake(page)
  await question(page).getByRole('button', { name: 'Tuesday, December 29' }).click()
  await expect(page.getByLabel('What went well?')).toHaveValue('Tuesday words')
  await press(page, 'Back')
  await expect(question(page)).toHaveCount(0)
  for (const n of [2, 3, 4]) { await onward(page); await expect(page.getByText(`${n} of 4`)).toBeVisible() }
  await wake(page)
  await page.waitForTimeout(100)
  await expect(question(page)).toHaveCount(0)
  await onward(page)
  await expect(slip(page)).toContainText('Tuesday, December 29')
  await expect(slip(page)).toContainText('Tuesday words')
})

test('it asks after a reload too, days later, and before the first press or letter counts', async ({ page }) => {
  await leftOpen(page)
  await expect.poll(async () => (await stored(page))['2026-12-29']?.well).toBe('Tuesday words')
  await at(page, '2027-01-02T20:00:00-05:00')
  await page.reload()
  await expect(question(page)).toBeVisible()
  await press(page, 'Go on with Tuesday, December 29, 2026')
  // The next evening again, with no signal at all from the browser that the page is back.
  await at(page, '2027-01-03T20:00:00-05:00')
  await page.getByLabel('What went well?').focus()
  await page.keyboard.press('x')
  await expect(question(page)).toBeVisible()
  await expect(page.locator('textarea')).toHaveValue('Tuesday words')
  await expect(question(page).getByRole('button')).toHaveText(['Go on with Tuesday, December 29, 2026', 'Start Sunday, January 3'])
  await question(page).getByRole('button', { name: 'Sunday, January 3' }).click()
  await heading(page, 'How was the day?')
  expect(await stored(page)).toEqual({ '2026-12-29': expect.objectContaining({ well: 'Tuesday words' }) })
})

test('an old check-in with nothing in it just makes way for today', async ({ page }) => {
  await open(page)
  await press(page, 'Check in')
  await onward(page)
  await at(page, '2027-01-01T20:00:00-05:00')
  await wake(page)
  await heading(page, /Friday, January\s1/)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await press(page, 'Check in')
  await expect(page.getByText('Friday, January 1')).toBeVisible()
  expect(await stored(page)).toEqual({})
})

test('nobody is asked who chose yesterday, or who is still busy when the clock passes 4:00', async ({ page }) => {
  await open(page, [], { at: NEXT_EVENING })
  await page.getByRole('link', { name: 'Check in for yesterday' }).click()
  await onward(page)
  await page.reload()
  await heading(page, 'What went well?')
  await wake(page)
  await page.waitForTimeout(100)
  await expect(question(page)).toHaveCount(0)

  await open(page, [], { at: '2026-12-30T03:50:00-05:00' })
  await press(page, 'Check in')
  await onward(page)
  await at(page, '2026-12-30T04:05:00-05:00')
  await wake(page)
  await page.getByLabel('What went well?').fill('Still up')
  await page.waitForTimeout(600)
  await expect(question(page)).toHaveCount(0)
  expect((await stored(page))['2026-12-29']!.well).toBe('Still up')
})

test('the screens say how far back a check-in can go, and what clearing the browser does', async ({ page }) => {
  await open(page, [day('2026-12-20')])
  await expect(page.getByText('Older days can’t be added.')).toBeVisible()
  await page.goto('./#/receipts')
  await expect(page.getByText('A new check-in can be for today or the day before, not for older days.')).toBeVisible()
  await page.goto('./#/settings')
  await expect(page.locator('section', { has: page.getByRole('heading', { name: 'Backup' }) })).toContainText('Clearing this browser’s data deletes them')
})

test('Save picture, Edit and Delete are on the first screen, however long the receipt is', async ({ page }) => {
  const list = Array.from({ length: 30 }, (_, i) => `Thing number ${i}`).join('\n')
  await open(page, [day('2026-12-29', { well: list })])
  for (const name of ['Save picture', 'Edit', 'Delete']) await expect(page.getByRole('button', { name })).toBeInViewport({ ratio: 1 })
  // At the end of the page they stand under the receipt, not on it.
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
  const [end, bar] = await Promise.all([slip(page).boundingBox(), page.getByRole('button', { name: 'Save picture' }).boundingBox()])
  expect(bar!.y).toBeGreaterThanOrEqual(end!.y + end!.height)
  // The note about it does not lie over them.
  await page.evaluate(() => { Object.defineProperty(navigator, 'canShare', { value: undefined }) })
  await Promise.all([page.waitForEvent('download'), press(page, 'Save picture')])
  const [note, now] = await Promise.all([page.getByText(/asked.*browser.*receipt-2026-12-29.png.*downloads/i).boundingBox(), page.getByRole('button', { name: 'Save picture' }).boundingBox()])
  expect(note!.y + note!.height).toBeLessThanOrEqual(now!.y)
})

test('the buttons never cut a line of the receipt in half, and its end scrolls clear of them', async ({ page }) => {
  test.setTimeout(90_000)
  const usual = day('2026-12-29', { mood: 5, energy: 2, focus: 3, stress: 5, well: 'Long walk before work\nSoup came out right\nCalled my sister', missed: 'Laundry\nGroceries', why: 'too-much', tomorrow: 'Expense report before ten', things: [{ label: 'Guitar', answer: 'partly' }, { label: 'A walk', answer: 'yes' }] })
  const long = day('2026-12-29', { well: Array.from({ length: 200 }, (_, i) => `Thing number ${i}`).join('\n') })
  for (const [width, height] of [[390, 844], [320, 568], [1366, 860]] as const) for (const [name, record] of [['usual', usual], ['long', long]] as const) {
    await page.setViewportSize({ width, height })
    await open(page, [record], { name: 'Sam' })
    const save = page.getByRole('button', { name: 'Save picture' })
    await expect(save).toBeInViewport({ ratio: 1 })
    const top = () => page.locator('.acts.bar').evaluate((e) => e.getBoundingClientRect().top)
    const paper = (await slip(page).boundingBox())!
    // The first view, and then on in small steps, so that lines of every size pass the edge.
    for (let y = 0; y <= 60; y += 6) {
      await page.evaluate((to) => scrollTo(0, to), y)
      const clip = { x: paper.x + 20, y: Math.floor(await top()) - 12, width: paper.width - 40, height: 12 }
      expect(await contrast(page, await page.screenshot({ clip })), `${name}, ${width} wide, scrolled by ${y}`).toBeLessThan(16)
    }
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
    const fade = await page.locator('.acts.bar').evaluate((e) => parseFloat(getComputedStyle(e, '::before').height) || 0)
    const end = (await slip(page).boundingBox())!
    expect(Math.round(end.y + end.height), `the end, ${name}, ${width} wide`).toBeLessThanOrEqual(Math.round(await top() - fade))
    await expect(save).toBeInViewport({ ratio: 1 })
  }
})

test('at 200 percent zoom on a phone the menu words stay apart, and nothing scrolls sideways', async ({ page }) => {
  await open(page, [day('2026-12-29', { mood: 5, energy: 2, focus: 3, stress: 5, well: 'Walk', missed: 'Laundry\nGroceries', why: 'tired', things: [{ label: 'Guitar', answer: 'partly' }] })], { things: ['Guitar'], name: 'Sam' })
  await page.setViewportSize({ width: 195, height: 422 })
  for (const path of ['/', '/receipts', '/week', '/settings', '/edit/2026-12-29', '/check-in/2026-12-30/1']) {
    await page.goto(`./#${path}`)
    await page.waitForTimeout(100)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0)
    // Every word is measured by its letters, not by its box.
    const over = await page.evaluate(() => {
      const words = [...document.querySelectorAll('.top a, thead th')].map((e) => { const r = document.createRange(); r.selectNodeContents(e); return { t: e.textContent, b: r.getBoundingClientRect() } })
      return words.flatMap((x, i) => words.slice(i + 1).filter((y) => x.b.left < y.b.right - 0.5 && y.b.left < x.b.right - 0.5 && x.b.top < y.b.bottom - 0.5 && y.b.top < x.b.bottom - 0.5).map((y) => `${x.t} on ${y.t}`))
    })
    expect(over, path).toEqual([])
    // No word on the slip is broken in the middle.
    const broken = await page.evaluate(() => [...document.querySelectorAll('.paper span')].flatMap((e) => [...e.firstChild!.textContent!.matchAll(/\S+/g)].filter((m) => {
      const r = document.createRange(); r.setStart(e.firstChild!, m.index); r.setEnd(e.firstChild!, m.index + m[0].length)
      return new Set([...r.getClientRects()].map((b) => Math.round(b.top))).size > 1
    }).map((m) => m[0])))
    expect(broken, path).toEqual([])
  }
})

test('high stress does not read as a good score', async ({ page }) => {
  await open(page, [day('2026-12-29', { mood: 5, stress: 5 })])
  await expect(slip(page).getByText('Stress').locator('..')).toContainText('very high, 5 / 5')
  await expect(slip(page).getByText('Mood').locator('..')).toHaveText(/^Mood\s*5 \/ 5$/)
  await page.goto('./#/week')
  await expect(page.getByRole('main')).toContainText('For stress, 5 is the hardest.')
  await page.goto('./#/edit/2026-12-29')
  await expect(page.getByRole('main')).toContainText('For stress, 5 is the hardest.')
})

test('“Why?” says that it covers the whole list', async ({ page }) => {
  await open(page, [], { path: '/check-in/2026-12-29/3' })
  await page.getByLabel('What got missed?').fill('Laundry')
  await expect(page.getByRole('group', { name: 'Why?', exact: true })).toBeVisible()
  await page.getByLabel('What got missed?').fill('Laundry\nGroceries')
  await expect(page.getByRole('group', { name: 'Why? One reason for the whole list.', exact: true })).toBeVisible()
})

test('a receipt dated ahead, after a wrong clock, can be reached in Week', async ({ page }) => {
  await open(page, [day('2027-01-12', { well: 'From a wrong clock' })], { path: '/week' })
  await page.getByRole('link', { name: 'Later' }).click()
  await page.getByRole('link', { name: 'Later' }).click()
  await expect(page.getByText('From a wrong clock')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Later' })).toHaveCount(0)
})

test('the picture writes a right-to-left line in its own direction', async ({ page }) => {
  await open(page, [day('2026-12-29', { well: 'היום היה טוב, really!\nWalk שלום' })])
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'canShare', { value: undefined })
    const w = Object.assign(window, { drawn: [] as [string, string][] })
    const real = CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText = function (text, x, y) { w.drawn.push([text, this.direction]); real.call(this, text, x, y) }
  })
  await Promise.all([page.waitForEvent('download'), press(page, 'Save picture')])
  const drawn = await page.evaluate(() => (window as unknown as { drawn: [string, string][] }).drawn)
  expect(drawn.find(([t]) => t.startsWith('היום'))![1]).toBe('rtl')
  expect(drawn.find(([t]) => t.startsWith('Walk'))![1]).toBe('ltr')
})

/** Two tabs change the same answer. This one goes Back, so it saves, and has to ask. */
test('after picking a version on the way out, nothing claims that it is not saved', async ({ page, context }) => {
  await open(page, [day('2026-12-29', { printed: null, well: 'Walk' })])
  await press(page, 'Continue')
  await press(page, 'Back')
  await heading(page, 'What went well?')
  const other = await context.newPage()
  await at(other, EVENING)
  await other.goto('./#/check-in/2026-12-29/2')
  await other.evaluate(() => { BroadcastChannel.prototype.postMessage = () => {} })
  await other.getByLabel('What went well?').fill('Theirs')
  await expect.poll(async () => (await stored(page))['2026-12-29']!.well).toBe('Theirs')
  await page.getByLabel('What went well?').fill('Mine')
  await page.goBack()
  await press(page, 'Keep this tab’s')
  await expect.poll(async () => (await stored(page))['2026-12-29']!.well).toBe('Mine')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByLabel('What went well?')).toHaveCount(0)
})

test('keeping this tab’s version in Edit says that it is saved, and shows the receipt', async ({ page, context }) => {
  await open(page, [day('2026-12-29', { well: 'Walk' })])
  await press(page, 'Edit')
  await page.getByLabel('What went well?').fill('Mine')
  const other = await context.newPage()
  await at(other, EVENING)
  await other.goto('./#/edit/2026-12-29')
  await other.getByLabel('What went well?').fill('Theirs')
  await press(other, 'Save changes')
  await expect(slip(other)).toContainText('Theirs')
  await press(page, 'Save changes')
  await press(page, 'Keep this tab’s')
  await expect(page.getByText('Changes saved')).toBeVisible()
  await expect(slip(page)).toContainText('Mine')
})

test('a backup is restored from the first screen, without a second button of the same name', async ({ page }) => {
  await page.clock.setFixedTime(new Date(EVENING))
  await page.goto('./')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('A receipt for your day')
  const [picker] = await Promise.all([page.waitForEvent('filechooser', { timeout: 5000 }), page.getByText('Restore a backup').click()])
  await picker.setFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ app: 'receipts', version: 1, saved: '2026-12-28T21:00', me: null, days: [day('2026-12-29', { well: 'x'.repeat(400) })] })) })
  await press(page, 'Restore')
  await expect(page.getByText('Restored 1 day')).toBeVisible()
  await expect(slip(page)).toContainText('x'.repeat(400))
})

test('no button speaks of printing', async ({ page }) => {
  await open(page, [], { path: '/check-in/2026-12-29/4' })
  await expect(page.locator('form.ask button[type=submit]')).toHaveText('Get receipt')
  await page.goto('./#/receipts')
  await expect(page.locator('body')).not.toContainText(/\bprint/i)
})
