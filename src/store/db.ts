import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import { blankDay, blankMe, same, type DayRecord, type Me } from '../rules/record.ts'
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
const looksSame = (a: Saved, b: Saved | null): boolean => !!b && same({ ...a, question: undefined }, { ...b, question: undefined })

export type Outcome<T> = { ok: true; now: T } | { ok: false; theirs: T | null }

/**
 * Writes the fields in which `next` differs from `seen`, in one step that no other tab can get between.
 * `seen` is the record as this tab last knew it, or null if it knew of none. If another tab changed one of those
 * same fields since, or deleted the record, nothing is written and the stored record comes back instead.
 * An answer never goes into a receipt that this tab has not seen: one printed since, or one with another print time.
 * `picked` means the person chose between two versions on screen: then any change since `seen` counts, in every field.
 */
export async function change<T extends Saved>(next: T, seen: T | null, expectDiary = false, picked = false): Promise<Outcome<T>> {
  const table = isDayRecord(next) ? 'days' : 'me'
  const key = isDayRecord(next) ? next.day : next.key
  const blank = (isDayRecord(next) ? blankDay(next.day) : blankMe()) as T
  const t = (await db()).transaction(['days', 'me'], 'readwrite')
  const store = t.objectStore(table)
  const stored = (await store.get(key)) as T | undefined
  // Even a brand new draft must stop if the entire diary disappeared before its first write.
  if (!stored && (seen || (expectDiary && !await t.objectStore('me').count() && !await t.objectStore('days').count()))) {
    await t.done; return { ok: false, theirs: null }
  }
  if (stored && ((picked && !looksSame(stored, seen)) || (seen && isDayRecord(seen) && isDayRecord(stored) && seen.printed && !stored.printed))) {
    await t.done; return { ok: false, theirs: stored }
  }

  const was: T = seen ?? blank
  const is: T = stored ?? blank
  const now: T = { ...is }
  const unseen = isDayRecord(is) && isDayRecord(was) && is.printed !== was.printed
  for (const f of Object.keys(next) as (keyof T)[]) {
    if (same(next[f], was[f]) || same(next[f], is[f])) continue
    // The first printing counts, whichever tab it was in, unless the person picked the other one.
    if (f === 'printed' && is[f] && !picked) continue
    if (f !== 'question' && (unseen || !same(was[f], is[f]))) { await t.done; return { ok: false, theirs: is } }
    now[f] = next[f]
  }
  if (isDayRecord(now) && now.printed) delete now.question
  await Promise.all([store.put(now as never), t.done])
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
    for (const d of file.days) if (take.has(d.day)) void t.objectStore('days').put(d).catch(() => {})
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
