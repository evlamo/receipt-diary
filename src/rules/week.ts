import { weekDays, type Day } from './day.ts'
import { lines } from './receipt.ts'
import { REASONS, SCORES, type DayRecord, type Reason } from './record.ts'

/** What the printed receipts of one week say. Counts and quotes only: a few days can't support averages, trends or causes. */
export function weekOf(start: Day, records: Record<Day, DayRecord>) {
  const days = weekDays(start)
  const printed = days.map((d) => (records[d]?.printed ? records[d] : null))
  const there = printed.filter((d) => d !== null)
  const said = (field: 'well' | 'missed') => there.flatMap((d) => lines(d[field]).map((text) => ({ day: d.day, text })))

  const why = new Map<Reason, number>()
  const things = new Map<string, { label: string; yes: number; partly: number; no: number }>()
  for (const d of there) {
    if (d.why) why.set(d.why, (why.get(d.why) ?? 0) + 1)
    for (const t of d.things) {
      const row = things.get(t.label) ?? { label: t.label, yes: 0, partly: 0, no: 0 }
      row[t.answer]++
      things.set(t.label, row)
    }
  }
  return {
    days,
    count: there.length,
    scores: SCORES.map(([k, label]) => ({ label, values: printed.map((d) => d?.[k] ?? null) })),
    well: said('well'),
    missed: said('missed'),
    why: [...why].map(([r, times]) => ({ label: REASONS[r], times })).sort((a, b) => b.times - a.times),
    things: [...things.values()],
  }
}
