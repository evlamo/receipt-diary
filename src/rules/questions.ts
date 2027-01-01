import { LIMITS, SCORES, type DayRecord, type Thing } from './record.ts'

export type Step = 'numbers' | 'well' | 'missed' | 'things' | 'tomorrow'

export const ASK: Record<Step, string> = {
  numbers: 'How was the day?',
  well: 'What went well?',
  missed: 'What got missed?',
  things: 'Did you get to these?',
  tomorrow: 'One thing for tomorrow',
}

/** The things to ask about: those already answered that day, then the ones in Settings. */
export function thingsFor(wanted: readonly string[], answered: readonly Thing[]): string[] {
  return [...new Set([...answered.map((t) => t.label), ...wanted.map((w) => w.trim()).filter(Boolean)])]
}

export const stepsFor = (things: readonly string[]): Step[] => ['numbers', 'well', 'missed', ...(things.length ? ['things' as const] : []), 'tomorrow']

export function answered(d: DayRecord, step: Step): boolean {
  switch (step) {
    case 'numbers': return SCORES.some(([k]) => d[k] !== null)
    case 'well': return d.well.trim() !== ''
    case 'missed': return d.missed.trim() !== '' || d.why !== null
    case 'things': return d.things.length > 0
    case 'tomorrow': return d.tomorrow.trim() !== ''
  }
}

const MOST: Partial<Record<Step, number>> = { well: LIMITS.long, missed: LIMITS.long, tomorrow: LIMITS.short }
export const tooLong = (d: DayRecord, step: Step): boolean => String(d[step as 'well']).length > (MOST[step] ?? Infinity)

/** Existing receipts can be corrected without changing an old, long answer. */
export const needsShortening = (d: DayRecord, saved?: DayRecord | null) =>
  (['well', 'missed', 'tomorrow'] as const).find(k => tooLong(d, k) && (!saved?.printed || saved.printed !== d.printed || saved[k] !== d[k]))

/** Where to go on: an answer that is too long, or else the question after the last answered one. Counted from 1. */
export function firstOpen(d: DayRecord, things: readonly string[]): number {
  const steps = stepsFor(things)
  const long = steps.findIndex((s) => tooLong(d, s))
  if (long >= 0) return long + 1
  if (d.question && steps.includes(d.question)) return steps.indexOf(d.question) + 1
  return Math.min(steps.findLastIndex((s) => answered(d, s)) + 2, steps.length)
}
