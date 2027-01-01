import { isDay, isStamp } from '../rules/day.ts'
import { ANSWERS, blankMe, LIMITS, REASONS, same, SCORES, type DayRecord, type Me, type Thing } from '../rules/record.ts'
import { ASK } from '../rules/questions.ts'
import type { All } from './db.ts'

/** Version 1 is the same file, with answers of at most 400 characters. Pages of that time refuse version 2 as newer. */
const VERSION = 2
/** Far above what a lifetime of days needs. It only stops a wrong file from freezing the page. */
export const MAX_BYTES = 50 * 1024 * 1024

export interface Backup { me: Me | null; days: DayRecord[] }

/** What a restore would do. `differ` holds the days as they are here, so a later change to one of them shows. */
export interface Plan { add: string[]; same: number; differ: DayRecord[]; me: 'none' | 'add' | 'same' | 'differ'; snapshot: All }

/** A restore makes a new printing here, even when the file came from this browser. */
function portable(day: DayRecord): DayRecord {
  const copy = { ...day }
  delete copy.receiptId
  return copy
}

export const backupText = (all: All, saved: string): string =>
  `${JSON.stringify({ app: 'receipts', version: VERSION, saved, me: all.me, days: Object.values(all.days).map(portable).sort((a, b) => a.day.localeCompare(b.day)) }, null, 1)}\n`

export function planOf(file: Backup, here: All): Plan {
  const plan: Plan = { add: [], same: 0, differ: [], me: 'none', snapshot: here }
  for (const d of file.days) {
    const mine = here.days[d.day]
    if (!mine) plan.add.push(d.day)
    else if (same(portable(mine), portable(d))) plan.same++
    else plan.differ.push(mine)
  }
  if (file.me) plan.me = !here.me || same(here.me, blankMe()) ? 'add' : same(here.me, file.me) ? 'same' : 'differ'
  return plan
}

/** The words of this error are shown as they are. */
export class BadBackup extends Error {}

type Raw = Record<string, unknown>
const isObject = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Reads a whole backup or none of it. */
export function readBackup(source: string): Backup {
  let o: unknown
  try { o = JSON.parse(source) } catch { o = null }
  if (!isObject(o) || o.app !== 'receipts' || typeof o.version !== 'number') throw new BadBackup('This isn’t a Receipts backup, or part of it is missing. Nothing was changed.')
  if (o.version > VERSION) throw new BadBackup('This backup needs a newer version of Receipts. Nothing was changed.')
  if (o.version !== 1 && o.version !== VERSION) damaged('its version')
  if (!Array.isArray(o.days)) damaged('its list of days')
  const days = o.days.map((d: unknown, i) => readDay(d, i))
  if (new Set(days.map((d) => d.day)).size !== days.length) damaged('one day is in it twice')
  return { me: o.me === null ? null : readMe(o.me), days }
}

function damaged(where: string): never {
  throw new BadBackup(`This backup is damaged: ${where}. Nothing was changed.`)
}

function readDay(v: unknown, i: number): DayRecord {
  if (!isObject(v) || !isDay(v.day)) damaged(`entry ${i + 1}`)
  const day = v.day
  const check = <T>(ok: boolean, value: unknown): T => (ok ? (value as T) : damaged(day))
  // The day's own answers have no limit here: one that is too long to print is saved whole, so it has to come back whole.
  const text = (x: unknown, most = Infinity) => check<string>(typeof x === 'string' && x.length <= most, x)
  const score = (x: unknown) => check<DayRecord['mood']>(x === null || (Number.isInteger(x) && Number(x) >= 1 && Number(x) <= 5), x)
  const thing = (x: unknown): Thing => {
    if (!isObject(x) || typeof x.answer !== 'string' || !Object.hasOwn(ANSWERS, x.answer) || !x.label) damaged(day)
    return { label: text(x.label, LIMITS.thing), answer: x.answer as Thing['answer'] }
  }
  const [mood, energy, focus, stress] = SCORES.map(([k]) => score(v[k])) as [DayRecord['mood'], DayRecord['mood'], DayRecord['mood'], DayRecord['mood']]
  const things = check<unknown[]>(Array.isArray(v.things) && v.things.length <= 50, v.things).map(thing)
  const labels = things.map(t => t.label.trim())
  if (labels.includes('')) damaged(day)
  if (new Set(labels).size !== labels.length) damaged(`the same thing appears twice on ${day}`)
  // The order is that of blankDay, so equal days compare as equal.
  return {
    day, mood, energy, focus, stress,
    well: text(v.well),
    missed: text(v.missed),
    why: check(v.why === null || (typeof v.why === 'string' && Object.hasOwn(REASONS, v.why)), v.why),
    things,
    tomorrow: text(v.tomorrow),
    printed: check(v.printed === null || isStamp(v.printed), v.printed),
    ...(typeof v.question === 'string' && Object.hasOwn(ASK, v.question) && !v.printed ? { question: v.question as keyof typeof ASK } : {}),
  }
}

function readMe(v: unknown): Me {
  if (!isObject(v) || typeof v.name !== 'string' || v.name.length > LIMITS.name || !Array.isArray(v.things) || v.things.length !== LIMITS.things || !v.things.every((t) => typeof t === 'string' && t.length <= LIMITS.thing)) damaged('the answers to the first questions')
  return { key: 'me', name: v.name, things: v.things }
}
