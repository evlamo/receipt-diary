import 'fake-indexeddb/auto'
import { readFileSync } from 'node:fs'
import { beforeEach, expect, test } from 'vitest'
import { blankDay, LIMITS, type DayRecord } from '../../src/rules/record.ts'
import { backupText, planOf, readBackup } from '../../src/store/backup.ts'
import { change, readAll, remove, restore, wipe } from '../../src/store/db.ts'
import { Editor } from '../../src/store/editor.ts'

const day = '2026-12-29', printed = `${day}T22:00`
const blank = blankDay(day), first = { ...blank, well: 'Walk' }
const long = 'x'.repeat(LIMITS.short + 1)
const read = async () => (await readAll()).days[day]!
const edit = (d: DayRecord) => new Editor(blank, d)
beforeEach(() => wipe())

test('a bookmark returning a receipt cannot sign off on later typing', async () => {
  await change(first, null)
  const a = edit(first)
  await edit(first).set({ printed }).save()
  const saving = a.set({ question: 'well' }).save()
  a.set({ well: 'Walk with a friend' })
  await saving
  expect((await read()).well).toBe('Walk')
  expect(a.draft.well).toBe('Walk with a friend')
  expect(a.problem?.kind).toBe('conflict')
  expect(await a.keepMine()).toBe(true)
  expect((await read()).well).toBe('Walk with a friend')
})

for (const how of ['delete and reprint', 'restore v1', 'restore v2']) test(`same minute, different receipt: ${how}`, async () => {
  await change({ ...first, printed }, null)
  const seen = await read(), a = edit(seen)
  const other = { ...first, printed, missed: 'Rain ☂\nBus ' }
  if (how === 'delete and reprint') {
    expect(await remove(seen)).toBe(true)
    await change(other, null)
  } else {
    const file = readBackup(JSON.stringify({ app: 'receipts', version: Number(how.at(-1)), me: null, days: [other] }))
    await restore(file, true, planOf(file, await readAll()))
    expect(planOf(file, await readAll()).same).toBe(1)
  }
  await a.set({ tomorrow: 'Call' }).save()
  expect((await read()).tomorrow).toBe('')
  expect(a.problem?.kind).toBe('conflict')
  expect(readBackup(backupText(await readAll(), printed)).days).toEqual([other])
})

for (const when of ['during', 'retry', 'pick', 'merge']) test(`a long answer stays whole and off the receipt: ${when}`, async () => {
  await change(first, null)
  let broken = when === 'retry'
  const a = new Editor(blank, first, (...args) => broken ? Promise.reject(new Error('full')) : change(...args))
  if (when === 'pick') {
    await edit(first).set({ printed }).save()
    expect(await a.set({ tomorrow: long }).save()).toBe(false)
    await a.keepMine()
  } else if (when === 'merge') {
    await edit(first).set({ tomorrow: long }).save()
    await a.set({ printed }).save()
  } else {
    const writing = a.set({ printed }).save()
    if (broken) { expect(await writing).toBe(false); broken = false }
    a.set({ tomorrow: long })
    await writing
    await a.save()
  }
  const d = await read()
  expect(Boolean(d.printed && d.tomorrow.length > LIMITS.short)).toBe(false)
  expect(a.draft.tomorrow).toBe(long)
})

test('the day guide covers an unfinished check-in on either side of the diary date', () => {
  const section = readFileSync('docs/troubleshooting.md', 'utf8').split('## The day is wrong')[1]!.split('##')[0]!
  expect(section).toMatch(/earlier or later/)
  expect(section).toMatch(/midnight.*4:00/)
})

for (const pick of ['mine', 'theirs']) test(`a moved bookmark alone does not repeat a choice: ${pick}`, async () => {
  await change(first, null)
  const mine = edit(first).set({ well: 'Here' })
  const other = edit(first).set({ well: 'There' })
  await other.save()
  expect(await mine.save()).toBe(false)
  await other.set({ question: 'tomorrow' }).save()
  expect(pick === 'mine' ? await mine.keepMine() : await mine.takeTheirs(await read())).toBe(true)
  expect(mine.draft.well).toBe(pick === 'mine' ? 'Here' : 'There')
  expect(await read()).toEqual(mine.draft)
})

test('choosing the other preview still means its shown words when the two copies now match', async () => {
  await change({ ...first, printed }, null)
  const receipt = await read()
  const a = edit(receipt).set({ well: 'Here' })
  const b = edit(receipt).set({ well: 'There' })
  await b.save()
  expect(await a.save()).toBe(false)
  const shown = await read()
  await b.set({ well: 'Here' }).save()
  expect(await a.takeTheirs(await read())).toBe(true)
  expect(await read()).toEqual(shown)
  expect(a.draft).toEqual(shown)
})

test('a print reply does not turn a check-in into Edit, even after the save finishes', async () => {
  await change(first, null)
  const a = edit(first)
  await edit(first).set({ printed }).save()
  await a.set({ question: 'well' }).save()
  expect(await a.set({ missed: 'One more word' }).save()).toBe(false)
  expect(a.problem?.kind).toBe('conflict')
  expect((await read()).missed).toBe('')
})

test('the transaction checks every text, even on a pick or an edit without a form', async () => {
  for (const key of ['well', 'missed', 'tomorrow'] as const) {
    await wipe()
    const text = 'x'.repeat((key === 'tomorrow' ? LIMITS.short : LIMITS.long) + 1)
    await change({ ...first, printed, [key]: text }, null)
    expect(await read()).toMatchObject({ printed: null, [key]: text })
    await change({ ...first, printed }, await read())
    const receipt = await read()
    expect(receipt.printed).toBe(printed)
    for (const pick of [false, true]) {
      expect((await change({ ...receipt, [key]: text }, receipt, false, pick)).ok).toBe(false)
      expect(await read()).toEqual(receipt)
    }
  }
})
