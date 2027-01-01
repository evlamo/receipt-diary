import 'fake-indexeddb/auto'
import { beforeEach, expect, test } from 'vitest'
import { blankDay, blankMe, LIMITS, type DayRecord, type Me } from '../../src/rules/record.ts'
import { backupText, planOf, readBackup } from '../../src/store/backup.ts'
import { change, readAll, remove, restore, wipe } from '../../src/store/db.ts'
import { Editor } from '../../src/store/editor.ts'

const DAY = '2026-12-29'
const day = (c: Partial<DayRecord> = {}): DayRecord => ({ ...blankDay(DAY), ...c })
const put = (d: DayRecord) => new Editor(blankDay(d.day), null).set(d).save()
const printedDay = (d: DayRecord) => ({ ...d, receiptId: expect.any(String) })
const stored = async (d = DAY) => (await readAll()).days[d]

beforeEach(() => wipe())

test('answers are saved as they are given, and only what changed is written', async () => {
  const e = new Editor(blankDay(DAY), null)
  e.set({ mood: 4 }); e.set({ well: 'W' }); e.set({ well: 'Walk' })
  expect(await e.save()).toBe(true)
  expect(await stored()).toEqual(day({ mood: 4, well: 'Walk' }))
  expect(e.dirty).toBe(false)
})

test('looking at a day saves nothing', async () => {
  expect(await new Editor(blankDay(DAY), null).save()).toBe(true)
  expect(await stored()).toBeUndefined()
})

test('skipping both first questions is saved too, so they are asked once', async () => {
  expect(await new Editor(blankMe(), null).keep().save()).toBe(true)
  expect((await readAll()).me).toEqual(blankMe())
})

test('what is typed during a save is saved by the next one', async () => {
  const e = new Editor(blankDay(DAY), null)
  const first = e.set({ well: 'One' }).save()
  e.set({ well: 'One two', focus: 2 })
  await first
  expect(await stored()).toMatchObject({ well: 'One two', focus: 2 })
})

test('typing during a save cannot replace an unseen change to that answer', async () => {
  const original = day({ well: 'One' })
  await put(original)
  const late = new Editor(blankDay(DAY), original)
  await new Editor(blankDay(DAY), original).set({ well: 'Other tab' }).save()
  const writing = late.set({ mood: 4 }).save()
  late.set({ well: 'My tab' })
  expect(await writing).toBe(false)
  expect(late.draft.well).toBe('My tab')
  expect(late.problem).toMatchObject({ kind: 'conflict', theirs: { well: 'Other tab' } })
  expect(await stored()).toMatchObject({ well: 'Other tab', mood: 4 })
  expect(await late.keepMine()).toBe(true)
  expect(await stored()).toMatchObject({ well: 'My tab', mood: 4 })
})

test('saving a deleted day again must not silently overwrite a restored copy', async () => {
  const old = day({ well: 'One', missed: 'Bring this back' })
  const e = new Editor(blankDay(DAY), old)
  e.sync(null)
  await put(day({ well: 'Other' }))
  expect(await e.keepMine()).toBe(false)
  expect(await stored()).toEqual(day({ well: 'Other' }))
  expect(e.draft).toEqual(old)
  expect(await e.keepMine()).toBe(true)
  expect(await stored()).toMatchObject(old)
})

test('two tabs answering different questions both count', async () => {
  await put(day({ mood: 3 }))
  const [a, b] = [new Editor(blankDay(DAY), (await stored())!), new Editor(blankDay(DAY), (await stored())!)]
  await a.set({ well: 'From A' }).save()
  await b.set({ missed: 'From B' }).save()
  expect(await stored()).toEqual(day({ mood: 3, well: 'From A', missed: 'From B' }))
  expect(b.draft.well).toBe('From A')
})

test('two tabs changing the same answer: nothing is replaced until the person picks', async () => {
  await put(day({ well: 'Walk' }))
  const [a, b] = [new Editor(blankDay(DAY), (await stored())!), new Editor(blankDay(DAY), (await stored())!)]
  await a.set({ well: 'Walk and lunch' }).save()
  expect(await b.set({ well: 'Walk, then rain' }).save()).toBe(false)
  expect(b.problem).toMatchObject({ kind: 'conflict', theirs: { well: 'Walk and lunch' } })
  expect((await stored())!.well).toBe('Walk and lunch')
  // Typing on does not slip past the question.
  expect(await b.set({ well: 'Walk, then rain, then sun' }).save()).toBe(false)
  expect((await stored())!.well).toBe('Walk and lunch')

  expect(await b.keepMine()).toBe(true)
  expect((await stored())!.well).toBe('Walk, then rain, then sun')

  expect(await a.set({ well: 'Third' }).save()).toBe(false)
  expect(await a.takeTheirs()).toBe(true)
  expect(a.draft.well).toBe('Walk, then rain, then sun')
  expect(a.dirty).toBe(false)
})

test('picking “mine” only covers what the person was shown', async () => {
  await put(day({ well: 'Walk' }))
  const [a, b] = [new Editor(blankDay(DAY), (await stored())!), new Editor(blankDay(DAY), (await stored())!)]
  await a.set({ well: 'A1' }).save()
  await b.set({ well: 'B' }).save()
  await a.set({ well: 'A2' }).save()
  expect(await b.keepMine()).toBe(false)
  expect(b.problem).toMatchObject({ theirs: { well: 'A2' } })
})

test('the same answer given twice is no conflict', async () => {
  const [a, b] = [new Editor(blankDay(DAY), null), new Editor(blankDay(DAY), null)]
  await a.set({ mood: 4 }).save()
  expect(await b.set({ mood: 4 }).save()).toBe(true)
})

test('two tabs starting the same day do not wipe each other', async () => {
  const [a, b] = [new Editor(blankDay(DAY), null), new Editor(blankDay(DAY), null)]
  await a.set({ mood: 4 }).save()
  expect(await b.set({ mood: 1, stress: 5 }).save()).toBe(false)
  expect(await stored()).toEqual(day({ mood: 4 }))
})

test('a receipt printed in two tabs keeps the first time', async () => {
  const [a, b] = [new Editor(blankDay(DAY), null), new Editor(blankDay(DAY), null)]
  await a.set({ printed: '2026-12-29T21:41' }).save()
  expect(await b.set({ printed: '2026-12-29T21:45' }).save()).toBe(true)
  expect(await stored()).toEqual(printedDay(day({ printed: '2026-12-29T21:41' })))
  expect(b.draft.printed).toBe('2026-12-29T21:41')
})

test('an answer never goes into a receipt that was printed or replaced in another tab unseen', async () => {
  for (const [first, other] of [
    [day({ mood: 3 }), day({ mood: 3, printed: '2026-12-29T21:41' })],
    [day({ mood: 3, printed: '2026-12-29T20:45' }), day({ mood: 3, printed: '2026-12-29T21:10' })],
  ] as const) {
    await wipe()
    await put(first)
    const original = (await stored())!
    const mine = new Editor(blankDay(DAY), original).set({ well: 'This well' })
    expect(await remove(original)).toBe(true)
    await put(other)
    expect(await mine.save()).toBe(false)
    expect(mine.problem).toEqual({ kind: 'conflict', theirs: printedDay(other) })
    expect(await stored()).toEqual(printedDay(other))
  }
})

test('the version picked is stored exactly as shown, with its print time', async () => {
  const other = day({ well: 'Other well', printed: '2026-12-29T21:10' })
  for (const printed of ['2026-12-29T20:45', '2026-12-29T22:00', null]) {
    const first = day({ well: 'old', printed })
    await wipe()
    await put(first)
    const original = (await stored())!
    const mine = new Editor(blankDay(DAY), original).set({ well: 'This well' })
    expect(await remove(original)).toBe(true)
    await put(other)
    expect(await mine.save()).toBe(false)
    const shown = mine.mine
    expect(shown).toMatchObject({ well: 'This well', printed: printed ?? other.printed })
    expect(await mine.keepMine()).toBe(true)
    expect(await stored()).toEqual(printedDay(shown))
    expect(mine.dirty).toBe(false)
  }
})

test('a day deleted in another tab does not come back unasked', async () => {
  await put(day({ well: 'Walk', mood: 3 }))
  const e = new Editor(blankDay(DAY), (await stored())!)
  expect(await remove((await stored())!)).toBe(true)
  expect(await e.set({ missed: 'Dentist' }).save()).toBe(false)
  expect(e.problem).toEqual({ kind: 'conflict', theirs: null })
  expect(await stored()).toBeUndefined()
  expect(await e.keepMine()).toBe(true)
  expect(await stored()).toEqual(day({ well: 'Walk', mood: 3, missed: 'Dentist' }))
})

test('news from another tab is shown, and never over words that are not saved yet', async () => {
  await put(day({ well: 'Walk' }))
  const e = new Editor(blankDay(DAY), (await stored())!)
  e.sync(day({ well: 'Walk and lunch' }))
  expect(e.draft.well).toBe('Walk and lunch')
  e.set({ missed: 'Dentist' })
  e.sync(day({ well: 'Other', missed: 'Bank' }))
  expect(e.draft).toMatchObject({ well: 'Walk and lunch', missed: 'Dentist' })
})

test('a day is only deleted as the person last saw it', async () => {
  await put(day({ well: 'Walk' }))
  const seen = (await stored())!
  await new Editor(blankDay(DAY), seen).set({ well: 'Walk and lunch' }).save()
  expect(await remove(seen)).toBe(false)
  expect((await stored())!.well).toBe('Walk and lunch')
  expect(await remove((await stored())!)).toBe(true)
  expect(await stored()).toBeUndefined()
})

test('when a save fails the words stay, and trying again saves them', async () => {
  let broken = true
  const e = new Editor(blankDay(DAY), null, (...a) => (broken ? Promise.reject(new DOMException('', 'QuotaExceededError')) : change(...a)))
  expect(await e.set({ well: 'Walk' }).save()).toBe(false)
  expect(e.problem).toEqual({ kind: 'failed' })
  expect(e.draft.well).toBe('Walk')
  broken = false
  expect(await e.save()).toBe(true)
  expect(e.problem).toBeNull()
  expect((await stored())!.well).toBe('Walk')
})

test('a live deletion keeps even the last saved draft until a choice', async () => {
  const seen = day({ well: 'Words', printed: '2026-12-29T20:00' })
  const e = new Editor(blankDay(DAY), seen)
  e.sync(null)
  expect(e.draft).toEqual(seen)
  expect(await e.save()).toBe(false)
  expect(await stored()).toBeUndefined()
  expect(await e.keepMine()).toBe(true)
  expect(await stored()).toEqual(printedDay(seen))
})

test('a stale wipe and a stale addition both wait, even for an unrelated change', async () => {
  const seen = await readAll()
  const f = { days: [blankDay('2026-12-30')], me: null }
  await put(day({ well: 'New words' }))
  expect((await restore(f, false, planOf(f, seen))).ok).toBe(false)
  expect(await wipe(seen)).toBe(false)
  expect(Object.values((await readAll()).days)).toEqual([day({ well: 'New words' })])
})

test('the version picked is kept whole, also where only the other tab changed an answer', async () => {
  const first = day({ well: 'old', missed: 'Expense report', printed: '2026-12-29T21:41' })
  for (const missed of ['Other missed', '']) {
    await wipe(); await put(first)
    const original = (await stored())!
    const mine = new Editor(blankDay(DAY), original).set({ well: 'This well' })
    await new Editor(blankDay(DAY), original).set({ well: 'Other well', missed }).save()
    expect(await mine.save()).toBe(false)
    const shown = mine.draft
    expect(await mine.keepMine()).toBe(true)
    expect(await stored()).toEqual(shown)
    expect(shown).toMatchObject({ well: 'This well', missed: 'Expense report' })
  }
})

test('a second change while the question is open is shown before a pick can remove anything', async () => {
  const first = day({ well: 'old', missed: 'Expense report', printed: '2026-12-29T21:41' })
  for (const missed of ['Replaced', '']) {
    await wipe(); await put(first)
    const original = (await stored())!
    const mine = new Editor(blankDay(DAY), original).set({ well: 'This well' })
    const other = new Editor(blankDay(DAY), original).set({ well: 'Other well' })
    await other.save()
    expect(await mine.save()).toBe(false)
    const shown = mine.draft
    await other.set({ missed }).save()
    expect(await mine.keepMine()).toBe(false)
    expect(mine.problem).toMatchObject({ kind: 'conflict', theirs: { well: 'Other well', missed } })
    expect(await stored()).toMatchObject({ well: 'Other well', missed })
    expect(await mine.keepMine()).toBe(true)
    expect(await stored()).toEqual(shown)
    // The pick is over: separate answers go together again without a question.
    await new Editor(blankDay(DAY), shown).set({ tomorrow: 'Call' }).save()
    expect(await mine.set({ well: 'Later' }).save()).toBe(true)
    expect(await stored()).toMatchObject({ well: 'Later', tomorrow: 'Call' })
  }
})

test('a pick between two equal versions still looks at what is stored now', async () => {
  for (const printed of ['2026-12-29T21:41', null]) for (const keep of [true, false]) {
    await wipe()
    const first = day({ well: 'old', missed: 'Expense report', printed })
    await put(first)
    const original = (await stored())!
    const mine = new Editor(blankDay(DAY), original).set({ well: 'This well' })
    const other = new Editor(blankDay(DAY), original).set({ well: 'Other well' })
    await other.save()
    expect(await mine.save()).toBe(false)
    await other.set({ well: 'This well' }).save()
    expect(await mine.keepMine()).toBe(true)
    expect(mine.problem).toBeNull()
    expect(await stored()).toEqual(mine.draft)
    if (keep) {
      // A later conflict still rechecks every field, even when the disputed answer now matches.
      await other.set({ well: 'Other again' }).save()
      expect(await mine.set({ well: 'Again' }).save()).toBe(false)
      await other.set({ well: 'Again', missed: '' }).save()
      expect(await mine.keepMine()).toBe(false)
      expect(mine.problem).toMatchObject({ kind: 'conflict', theirs: { missed: '' } })
      mine.set({ well: 'This well' })
    }
    expect(await mine.keepMine()).toBe(true)
    expect(await stored()).toMatchObject({ well: 'This well', missed: 'Expense report' })
    // The pick is over, so separate answers go together again.
    await new Editor(blankDay(DAY), await stored()).set({ tomorrow: 'Call' }).save()
    expect(await mine.set({ well: 'Later' }).save()).toBe(true)
    expect(await stored()).toMatchObject({ well: 'Later', missed: 'Expense report', tomorrow: 'Call' })
  }
})

test('a pick between two equal settings also looks at what is stored now', async () => {
  const me: Me = { key: 'me', name: 'Sam', things: ['Guitar', '', ''] }
  await new Editor(blankMe(), null).set(me).save()
  const mine = new Editor<Me>(blankMe(), me).set({ name: 'Mine' })
  const other = new Editor<Me>(blankMe(), me).set({ name: 'Other' })
  await other.save()
  expect(await mine.save()).toBe(false)
  await other.set({ name: 'Mine' }).save()
  expect(await mine.keepMine()).toBe(true)
  expect((await readAll()).me).toEqual(mine.draft)
  await other.set({ name: 'Other again' }).save()
  expect(await mine.set({ name: 'Again' }).save()).toBe(false)
  await other.set({ name: 'Again', things: ['', '', ''] }).save()
  expect(await mine.keepMine()).toBe(false)
  mine.set({ name: 'Mine' })
  expect(await mine.keepMine()).toBe(true)
  expect((await readAll()).me).toMatchObject({ name: 'Mine', things: ['Guitar', '', ''] })
})

test('the same for the settings', async () => {
  const me: Me = { key: 'me', name: 'Sam', things: ['Guitar', '', ''] }
  await new Editor(blankMe(), null).set(me).save()
  const mine = new Editor<Me>(blankMe(), me).set({ name: 'Mine' })
  const other = new Editor<Me>(blankMe(), me).set({ name: 'Other' })
  await other.save()
  expect(await mine.save()).toBe(false)
  await other.set({ things: ['', '', ''] }).save()
  expect(await mine.keepMine()).toBe(false)
  expect(await mine.keepMine()).toBe(true)
  expect((await readAll()).me).toMatchObject({ name: 'Mine', things: ['Guitar', '', ''] })
})

test('a check-in kept over a receipt printed in the other tab stays printed', async () => {
  const first = day({ well: 'old' })
  await put(first)
  const mine = new Editor(blankDay(DAY), first).set({ well: 'This well' })
  await new Editor(blankDay(DAY), first).set({ well: 'Other well', missed: 'Other missed', printed: '2026-12-29T21:41' }).save()
  expect(await mine.save()).toBe(false)
  expect(await mine.keepMine()).toBe(true)
  expect(await stored()).toMatchObject({ well: 'This well', missed: '', printed: '2026-12-29T21:41' })
})

test('a pick is asked again when the other version became a receipt in the meantime', async () => {
  const first = day({ well: 'old' })
  await put(first)
  const mine = new Editor(blankDay(DAY), first).set({ well: 'This well' })
  const other = new Editor(blankDay(DAY), first).set({ well: 'Other well' })
  await other.save()
  expect(await mine.save()).toBe(false)
  await other.set({ printed: '2026-12-29T21:41' }).save()
  expect(await mine.keepMine()).toBe(false)
  expect(mine.problem).toMatchObject({ kind: 'conflict', theirs: { well: 'Other well', printed: '2026-12-29T21:41' } })
  expect(await stored()).toMatchObject({ well: 'Other well', printed: '2026-12-29T21:41' })
  expect(await mine.keepMine()).toBe(true)
  expect(await stored()).toMatchObject({ well: 'This well', printed: '2026-12-29T21:41' })
})

// Backup

const me = (c: Partial<Me> = {}): Me => ({ ...blankMe(), ...c })
const file = (days: DayRecord[], m: Me | null = null) => readBackup(backupText({ me: m, days: Object.fromEntries(days.map((d) => [d.day, d])) }, '2026-12-30T10:00'))
const full = day({ mood: 4, energy: 2, focus: 3, stress: 5, well: 'Walk ☂️\n“Slides”', missed: 'Dentist', why: 'put-off', things: [{ label: 'Guitar', answer: 'partly' }], tomorrow: 'Call', printed: '2026-12-30T00:20' })

test('a backup brings back every answer, letter for letter', async () => {
  await put(full); await put({ ...blankDay('2026-12-30'), well: 'Not finished' })
  await new Editor(blankMe(), null).set({ name: 'Sam', things: ['Guitar', '', ''] }).save()
  const before = await readAll()
  const text = backupText(before, '2026-12-30T10:00')
  await wipe()
  expect(await readAll()).toEqual({ me: null, days: {} })
  const f = readBackup(text)
  expect(await restore(f, false, planOf(f, await readAll()))).toMatchObject({ ok: true })
  const after = await readAll()
  expect(after.days[DAY]!.receiptId).not.toBe(before.days[DAY]!.receiptId)
  expect(after).toEqual({ ...before, days: { ...before.days, [DAY]: printedDay(before.days[DAY]!) } })
  expect(backupText(after, '2026-12-30T10:00')).toBe(text)
})

test('restore adds what is missing, keeps what differs unless told otherwise, and never deletes', async () => {
  const mine = day({ well: 'Mine' })
  const extra = { ...blankDay('2026-12-01'), well: 'Only here' }
  await put(mine); await put(extra)
  const f = file([day({ well: 'Theirs' }), { ...blankDay('2026-12-28'), well: 'Only there' }])
  const plan = planOf(f, await readAll())
  expect(plan.add).toEqual(['2026-12-28'])
  expect(plan.differ.map((d) => d.day)).toEqual([DAY])

  await restore(f, false, plan)
  expect((await readAll()).days).toMatchObject({ [DAY]: { well: 'Mine' }, '2026-12-01': { well: 'Only here' }, '2026-12-28': { well: 'Only there' } })
  await restore(f, true, planOf(f, await readAll()))
  expect((await readAll()).days).toMatchObject({ [DAY]: { well: 'Theirs' }, '2026-12-01': { well: 'Only here' } })
})

test('if a day changed after the question was asked, nothing is replaced and the question comes again', async () => {
  await put(day({ well: 'Mine' }))
  const f = file([day({ well: 'Theirs' })])
  const plan = planOf(f, await readAll())
  await new Editor(blankDay(DAY), (await stored())!).set({ well: 'Mine, and more' }).save()
  const r = await restore(f, true, plan)
  expect(r.ok).toBe(false)
  expect((await stored())!.well).toBe('Mine, and more')
  expect(r.plan.differ[0]!.well).toBe('Mine, and more')
})

test('the first answers count as different only when something was written', () => {
  const f = file([], me({ name: 'Sam' }))
  expect(planOf(f, { me: null, days: {} }).me).toBe('add')
  expect(planOf(f, { me: me(), days: {} }).me).toBe('add')
  expect(planOf(f, { me: me({ name: 'Sam' }), days: {} }).me).toBe('same')
  expect(planOf(f, { me: me({ name: 'Alex' }), days: {} }).me).toBe('differ')
})

test('damaged, foreign and newer files are refused whole', () => {
  const ok = JSON.parse(backupText({ me: me({ name: 'Sam' }), days: { [DAY]: full } }, '2026-12-30T10:00'))
  const broken = (f: (o: any) => void) => { const o = structuredClone(ok); f(o); return () => readBackup(JSON.stringify(o)) }
  expect(() => readBackup(JSON.stringify(ok))).not.toThrow()
  for (const text of ['', 'hello', '[]', 'null', '{"app":"other"}', JSON.stringify(ok).slice(0, -20)]) expect(() => readBackup(text), text).toThrow(/isn’t a Receipts backup/)
  expect(broken((o) => { o.version = 3 })).toThrow(/newer version/)
  for (const f of [
    (o: any) => { o.days[0].day = '2026-02-30' }, (o: any) => { o.days[0].mood = 6 }, (o: any) => { o.days[0].mood = '4' }, (o: any) => { o.days[0].well = ['x'] }, (o: any) => { o.me.name = 'x'.repeat(LIMITS.name + 1) },
    (o: any) => { o.days[0].why = 'toString' }, (o: any) => { o.days[0].things = [{ label: 'Guitar', answer: 'maybe' }] }, (o: any) => { o.days[0].things = [{ label: '', answer: 'yes' }] },
    (o: any) => { o.days[0].printed = 'yesterday' }, (o: any) => { delete o.days[0].missed }, (o: any) => { o.days.push(o.days[0]) }, (o: any) => { o.days = {} }, (o: any) => { o.me.things = ['a'] }, (o: any) => { o.me.name = 5 },
  ]) expect(broken(f), String(f)).toThrow(/damaged/)
})

test('a file from the first version still restores, and a new one says that it needs the new version', () => {
  const days = [day({ well: 'x'.repeat(400), missed: 'y'.repeat(400), tomorrow: 'z'.repeat(140), printed: '2026-12-29T21:41' })]
  const old = JSON.stringify({ app: 'receipts', version: 1, saved: '2026-12-29T21:50', me: me({ name: 'Sam' }), days })
  expect(readBackup(old)).toEqual({ me: me({ name: 'Sam' }), days })
  // The first version took no answer over 400 characters, and would call such a file damaged.
  expect(JSON.parse(backupText({ me: null, days: {} }, '2026-12-30T10:00')).version).toBe(2)
})

test('whatever was saved comes back from a backup, however long it is', () => {
  const d = day({ well: 'x'.repeat(LIMITS.long + 1), missed: 'y'.repeat(50_000), tomorrow: 'z'.repeat(LIMITS.short + 1) })
  expect(file([d]).days).toEqual([d])
})
