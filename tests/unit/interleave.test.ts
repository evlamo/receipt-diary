import 'fake-indexeddb/auto'
import assert from 'node:assert/strict'
import { test } from 'vitest'
import { blankDay, LIMITS, type DayRecord } from '../../src/rules/record.ts'
import { planOf } from '../../src/store/backup.ts'
import { change, readAll, remove, restore, wipe } from '../../src/store/db.ts'
import { Editor } from '../../src/store/editor.ts'

const day = '2026-12-29', blank = blankDay(day), printed = `${day}T21:00`
const fields = ['well', 'missed', 'tomorrow'] as const
const read = async () => (await readAll()).days[day] ?? null
// Compare what a person picked, not a bookmark or any internal bookkeeping.
const shown = (d: DayRecord | null) => d && Object.fromEntries(Object.keys(blank).map(k => [k, d[k as keyof DayRecord]]))
const start = Number(process.env.DIARY_SEED ?? 7100), count = Number(process.env.DIARY_RUNS ?? 60)

test(`shared diary: ${count} schedules from seed ${start}`, async () => {
  const failures = new Map<string, string>()
  for (let seed = start; seed < start + count; seed++) {
    const log: string[] = []
    try { await schedule(seed, log) } catch (error) {
      const message = String(error).split('\n')[0]!
      if (!failures.has(message)) failures.set(message, `seed ${seed}: ${log.join(', ')}: ${message}`)
    }
  }
  assert.equal(failures.size, 0, [...failures.values()].join('\n'))
}, 300_000)

async function schedule(seed: number, log: string[]) {
  let state = Math.imul(seed, 2654435761)
  const roll = (n: number) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return Math.floor(state / 2 ** 32 * n)
  }
  await wipe()
  const initial = { ...blank, well: 'Start', printed: roll(2) ? printed : null }
  await change(initial, null)
  let stored = await read()
  // Independent identity: count physical replacements, even if the clock and all the words match.
  let generation = 1
  function open() {
    let fail = false
    const tab = {
      seen: stored?.printed ? generation : 0,
      edit: !!stored?.printed,
      words: {} as Partial<Record<typeof fields[number], string>>,
      fail: (value: boolean) => { fail = value },
      editor: new Editor(blank, stored, async (...args) => {
        if (fail) { fail = false; throw new Error('full') }
        return change(...args)
      }),
    }
    return tab
  }
  const tabs = Array.from({ length: 2 + roll(2) }, open)
  for (let step = 0; step < 26; step++) {
    const which = roll(tabs.length), tab = tabs[which]!, e = tab.editor
    const previous = stored
    const op = roll(13)
    const word = `${which}:${step}`
    const type = () => {
      const field = fields[roll(fields.length)]!
      const text = field === 'tomorrow' && !roll(3) ? word.repeat(60) : word
      log.push(`${which} ${field}${text.length > 140 ? ' long' : ''}`)
      tab.words[field] = text
      e.set({ [field]: text })
    }
    let picked: DayRecord | null | undefined
    const bookmark = op === 9 && !e.draft.printed && !e.pending && e.draft.question !== 'well'
    let outside = false
    if (op === 0 && stored) {
      log.push('delete'); outside = true
      assert(await remove(stored))
    } else if (op === 1 || op === 2) {
      outside = true
      const next = { ...blank, well: 'Start', missed: word, printed }
      if (op === 1) {
        log.push('restore')
        const file = { days: [next], me: null }
        assert((await restore(file, true, planOf(file, await readAll()))).ok)
      } else {
        log.push('reprint')
        if (stored) assert(await remove(stored))
        await change(next, null)
      }
      generation++
    } else if (op === 3) {
      log.push(`${which} news`)
      const clean = !e.pending
      e.sync(stored)
      if (clean && !e.pending && e.draft.printed && tab.edit) tab.seen = generation
    } else if (e.problem?.kind === 'conflict') {
      if (roll(2)) {
        log.push(`${which} mine`)
        const preview = e.mine
        if (await e.keepMine()) picked = preview
        else if (!e.problem && stored?.printed) tab.seen = generation
      } else {
        log.push(`${which} theirs`)
        const preview = e.problem.theirs
        const equal = JSON.stringify(shown(e.mine)) === JSON.stringify(shown(stored))
        e.takeTheirs(stored)
        if (!e.problem) {
          picked = equal ? stored : preview
          if (!stored) tabs[which] = open()
          tab.words = {}
        }
      }
    } else if (op === 4 && !e.pending) {
      log.push(`${which} reopen`); tabs[which] = open()
    } else if (op < 7) type()
    else {
      if (op === 7 && e.dirty) { tab.fail(true); log.push('fail') }
      if (op === 8 && !e.draft.printed) { log.push('print'); e.set({ printed }) }
      if (op === 9 && !e.draft.printed) { log.push('bookmark'); e.set({ question: 'well' }) }
      log.push(`${which} save`)
      const saving = e.save()
      // IndexedDB has not replied. The next keystroke can race even a successful save.
      if (op >= 9 && op <= 11) type()
      await saving
      tab.fail(false)
    }
    stored = await read()
    if (stored?.printed) {
      assert(stored.tomorrow.length <= LIMITS.short && stored.well.length <= LIMITS.long && stored.missed.length <= LIMITS.long, 'overlong print')
      if (!previous?.printed && !outside) generation++
    }
    if (picked !== undefined) {
      assert.deepEqual(shown(stored), shown(picked), 'different from pick')
      tab.seen = stored?.printed ? generation : 0
    } else if (!outside && previous?.printed && tab.seen !== generation) {
      assert.deepEqual(shown(stored), shown(previous), tab.seen ? 'same-minute replacement' : bookmark ? 'unseen print on bookmark' : 'unseen print')
    }
    for (const t of tabs) for (const key of fields) {
      const pending = t.words[key]
      if (pending === undefined) continue
      if (!t.editor.pending) {
        assert.equal(stored?.[key], pending, 'clean without saving the words')
        delete t.words[key]
      } else assert.equal(t.editor.draft[key], pending, 'lost unsaved words')
    }
  }
}
