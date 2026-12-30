import { fullDay, printedAt } from './day.ts'
import { ANSWERS, REASONS, SCORES, type DayRecord, type Score } from './record.ts'

export interface Receipt {
  day: string
  date: string
  time: string
  name: string
  scores: { label: string; value: Score; word?: string }[]
  well: string[]
  missed: string[]
  why: string | null
  things: { label: string; answer: string }[]
  tomorrow: string
  blank: boolean
  total: string
  closing: string
}

export const lines = (text: string): string[] => text.split('\n').map((l) => l.trim()).filter(Boolean)

/** Stress is the one number where 5 is hard, so on the receipt it is said in words too. */
const STRESS = ['very low', 'low', 'medium', 'high', 'very high']

/** Turns a day into its receipt. It repeats and leaves out, and never adds a judgment: every day ends the same way. */
export function receiptOf(d: DayRecord, name: string): Receipt {
  const said = {
    scores: SCORES.flatMap(([k, label]) => (d[k] === null ? [] : [{ label, value: d[k], ...(k === 'stress' && { word: STRESS[d[k] - 1] }) }])),
    well: lines(d.well),
    missed: lines(d.missed),
    why: d.why && REASONS[d.why],
    things: d.things.map((t) => ({ label: t.label, answer: ANSWERS[t.answer] })),
    tomorrow: lines(d.tomorrow).join(' '),
  }
  return {
    day: d.day,
    date: fullDay(d.day),
    time: d.printed ? printedAt(d.day, d.printed) : '',
    name: name.trim(),
    ...said,
    blank: Object.values(said).every((v) => !v || v.length === 0),
    total: '1 day',
    closing: 'Nothing owed for this day',
  }
}
