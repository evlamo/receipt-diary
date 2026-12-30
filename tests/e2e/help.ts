import AxeBuilder from '@axe-core/playwright'
import { expect, test as base, type Page } from '@playwright/test'
import { blankDay, type DayRecord } from '../../src/rules/record.ts'

/** Every test fails if a page throws or prints an error, or asks for an address outside its own folder. */
export const test = base.extend<{ quiet: void }>({
  quiet: [async ({ context, baseURL }, use) => {
    const heard: string[] = []
    context.on('weberror', (e) => heard.push(e.error().message))
    context.on('console', (m) => { if (m.type() === 'error') heard.push(m.text()) })
    context.on('request', (r) => { if (!r.url().startsWith(baseURL!) && !r.url().startsWith('blob:')) heard.push(`asked for ${r.url()}`) })
    await use()
    expect(heard, 'errors on the page').toEqual([])
  }, { auto: true }],
})
export { expect }

export const day = (d: string, c: Partial<DayRecord> = {}): DayRecord => ({ ...blankDay(d), printed: `${d}T21:00`, ...c })

/** A Tuesday evening in New York, unless a test needs another moment. */
export const EVENING = '2026-12-29T21:41:00-05:00'

/** Opens the page at a moment, with these days already saved. */
export async function open(page: Page, days: DayRecord[] = [], o: { at?: string; path?: string; things?: string[]; name?: string } = {}) {
  await page.clock.setFixedTime(new Date(o.at ?? EVENING))
  await page.goto('./#/')
  await expect(page.locator('h1')).toBeAttached()
  await page.evaluate(([list, me]) => new Promise<void>((ok, no) => {
    const r = indexedDB.open('receipts', 1)
    r.onerror = () => no(r.error)
    r.onsuccess = () => {
      const t = r.result.transaction(['days', 'me'], 'readwrite')
      for (const d of list) t.objectStore('days').put(d)
      t.objectStore('me').put(me)
      t.oncomplete = () => { r.result.close(); ok() }
    }
  }), [days, { key: 'me', name: o.name ?? '', things: [...(o.things ?? []), '', '', ''].slice(0, 3) }] as const)
  await page.goto(`./#${o.path ?? '/'}`)
  await page.reload()
  await expect(page.locator('h1')).toBeAttached()
}

export const stored = (page: Page) => page.evaluate(() => new Promise<Record<string, DayRecord>>((ok) => {
  const r = indexedDB.open('receipts', 1)
  r.onsuccess = () => {
    const q = r.result.transaction('days').objectStore('days').getAll()
    q.onsuccess = () => { r.result.close(); ok(Object.fromEntries((q.result as DayRecord[]).map((d) => [d.day, d]))) }
  }
}))

export const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click()
export const heading = (page: Page, name: string | RegExp) => expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
export const slip = (page: Page) => page.getByRole('article', { name: /^Receipt for/ })

/** No accessibility faults, nothing wider than the window, and nothing too small for a thumb. */
export async function sound(page: Page, where: string) {
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`), where).toEqual([])
  const size = page.viewportSize()!
  for (const width of [size.width, 320]) {
    await page.setViewportSize({ width, height: size.height })
    const wide = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('body *')].filter((e) => {
      const b = e.getBoundingClientRect()
      return b.width > 1 && !e.closest('.hide, svg') && (b.right > innerWidth + 1 || b.left < -1)
    }).map((e) => `${e.tagName}.${e.className}`))
    expect(wide, `${where}, ${width} wide`).toEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${where}, ${width} wide`).toBeLessThanOrEqual(0)
    const small = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('button, nav a, .month a, .other a, .pick label, input[type=text], textarea')].filter((e) => e.checkVisibility()).map((e) => ({ e, b: e.getBoundingClientRect() })).filter(({ b }) => b.height < 43.5 || b.width < 43.5).map(({ e, b }) => `${e.textContent} ${b.width}x${b.height}`))
    expect(small, `${where}: small`).toEqual([])
  }
  await page.setViewportSize(size)
}
