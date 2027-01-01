import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import { blankDay, blankMe, same, type DayRecord, type Me } from '../rules/record.ts'
import { needsShortening } from '../rules/questions.ts'
import { planOf, type Backup, type Plan } from './backup.ts'

/** Everything saved: one record for each day, and the first answers. */
export interface All { me: Me | null; days: Record<string, DayRecord> }
export type Saved = DayRecord | Me

interface Tables extends DBSchema {
  days: { key: string; value: DayRecord }
  me: { key: string; value: Me }
}

let open: Promise<IDBPDatabase<Tables>> | null = null

function db(): Promise<IDBPDatabase<Tables>> {
  open ??= openDB<Tables>('receipts', 1, {
    upgrade(d) {
      d.createObjectStore('days', { keyPath: 'day' })
      d.createObjectStore('me', { keyPath: 'key' })
    },
    // A newer version in another tab, or the browser itself, may need this one closed. The next use opens it again.
    blocking: () => { void open?.then((d) => d.close()); open = null },
    terminated: () => { open = null },
  }).catch((e: unknown) => { open = null; throw e })
  return open
}

export async function readAll(): Promise<All> {
  const t = (await db()).transaction(['days', 'me'])
  const [days, me] = await Promise.all([t.objectStore('days').getAll(), t.objectStore('me').get('me')])
  return { me: me ?? null, days: Object.fromEntries(days.map((d) => [d.day, d])) }
}

const isDayRecord = (r: Saved): r is DayRecord => 'day' in r

/** What the question about two versions shows: every answer and the time of printing, but not which screen comes next. */
export const looksSame = (a: Saved | null, b: Saved | null): boolean =>
  !a || !b ? a === b : same({ ...a, question: undefined, receiptId: undefined }, { ...b, question: undefined, receiptId: undefined })

export const samePrinting = (a: Saved | null, b: Saved | null) =>
  !!a && !!b && isDayRecord(a) && isDayRecord(b) && a.printed === b.printed && a.receiptId === b.receiptId
const newPrinting = (day: DayRecord) => ({ ...day, receiptId: crypto.getRandomValues(new Uint32Array(4)).join('.') })

export type Outcome<T> = { ok: true; now: T } | { ok: false; theirs: T | null; long?: boolean }

/** Merge only independent answers to the same draft or receipt. A pick replaces the
 * whole preview instead. Check the result, not just what was in the form at submit. */
export async function change<T extends Saved>(next: T, seen: T | null, expectDiary = false, picked = false): Promise<Outcome<T>> {
  const table = isDayRecord(next) ? 'days' : 'me'
  const key = isDayRecord(next) ? next.day : next.key
  const blank = (isDayRecord(next) ? blankDay(next.day) : blankMe()) as T
  const t = (await db()).transaction(['days', 'me'], 'readwrite')
  const store = t.objectStore(table)
  const stored = (await store.get(key)) as T | undefined
  const stop = async (long = false): Promise<Outcome<T>> => {
    await t.done
    return { ok: false, theirs: stored ?? null, ...(long && { long }) }
  }
  // Even a brand new draft must stop if the diary disappeared before its first write.
  if (!stored && (seen || (expectDiary && !await t.objectStore('me').count() && !await t.objectStore('days').count()))) return stop()
  const was = seen ?? blank
  const current = stored ?? blank
  const different = isDayRecord(current) && !samePrinting(current, was)
  if (picked && (different || !looksSame(stored ?? null, seen))) {
    if (stored && looksSame(stored, next)) { await t.done; return { ok: true, now: stored } }
    return stop()
  }
  let now = { ...(picked ? next : current) }
  if (!picked) {
    if (different && isDayRecord(was) && was.printed) return stop()
    for (const f of Object.keys(next) as (keyof T)[]) {
      if (f === 'receiptId' || same(next[f], was[f]) || same(next[f], current[f])) continue
      if (f === 'printed' && current[f]) continue
      if (f !== 'question' && (different || !same(was[f], current[f]))) return stop()
      now[f] = next[f]
    }
  }
  if (isDayRecord(now) && isDayRecord(current) && now.printed) {
    if (needsShortening(now, current)) {
      if (current.printed || picked) return stop(true)
      // Another answer may have arrived with the merge. Save the full draft instead.
      now.printed = null
    } else {
      delete now.question
      if (!current.printed || now.printed !== current.printed) now = newPrinting(now) as T
      else if (current.receiptId) now.receiptId = current.receiptId
      else delete now.receiptId
    }
  }
  if (same(now, stored)) await t.done
  else await Promise.all([store.put(now as never), t.done])
  return { ok: true, now }
}

/** Deletes a day, but only if it is still what the person saw. */
export async function remove(seen: DayRecord): Promise<boolean> {
  const t = (await db()).transaction('days', 'readwrite')
  const stored = await t.store.get(seen.day)
  const go = !stored || same(stored, seen)
  if (go) await t.store.delete(seen.day)
  await t.done
  return go
}

/** Adds the days that are missing. Replaces the ones that differ only when told to, and only if they are still the ones the person was asked about. */
export async function restore(file: Backup, replace: boolean, shown: Plan): Promise<{ ok: boolean; plan: Plan }> {
  const t = (await db()).transaction(['days', 'me'], 'readwrite')
  const [days, me] = await Promise.all([t.objectStore('days').getAll(), t.objectStore('me').get('me')])
  const plan = planOf(file, { me: me ?? null, days: Object.fromEntries(days.map((d) => [d.day, d])) })
  if (!same(plan.snapshot, shown.snapshot)) { await t.done; return { ok: false, plan } }
  const take = new Set([...plan.add, ...(replace ? plan.differ.map((d) => d.day) : [])])
  try {
    // A synchronous put failure must also roll back earlier requests.
    for (const d of file.days) if (take.has(d.day)) void t.objectStore('days').put(d.printed ? newPrinting(d) : d).catch(() => {})
    if (file.me && (plan.me === 'add' || (plan.me === 'differ' && replace))) void t.objectStore('me').put(file.me).catch(() => {})
  } catch (error) {
    t.abort()
    await t.done.catch(() => {})
    throw error
  }
  await t.done
  return { ok: true, plan }
}

export async function wipe(shown?: All): Promise<boolean> {
  const t = (await db()).transaction(['days', 'me'], 'readwrite')
  const days = t.objectStore('days'), me = t.objectStore('me')
  if (shown) {
    const [list, first] = await Promise.all([days.getAll(), me.get('me')])
    if (!same(list, Object.values(shown.days)) || !same(first ?? null, shown.me)) { await t.done; return false }
  }
  // A synchronous failure starting the second clear must not commit the first.
  try {
    void days.clear().catch(() => {})
    void me.clear().catch(() => {})
  } catch (error) {
    t.abort()
    await t.done.catch(() => {})
    throw error
  }
  await t.done
  return true
}
