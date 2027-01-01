import type { Day } from './day.ts'

/** What is saved. Every answer can be missing. */

export const SCORES = [['mood', 'Mood'], ['energy', 'Energy'], ['focus', 'Focus'], ['stress', 'Stress']] as const
export type Score = 1 | 2 | 3 | 4 | 5

export const REASONS = { forgot: 'Forgot', tired: 'Tired', 'put-off': 'Put it off', interrupted: 'Interrupted', 'too-much': 'Too much on', chose: 'Chose not to', other: 'Something else' } as const
export type Reason = keyof typeof REASONS

export const ANSWERS = { yes: 'Yes', partly: 'Partly', no: 'Not today' } as const
export type Answer = keyof typeof ANSWERS
/** One of the person's own things. The words are kept with the answer, so a change in Settings never rewrites an old receipt. */
export interface Thing { label: string; answer: Answer }

export interface DayRecord {
  day: Day
  mood: Score | null
  energy: Score | null
  focus: Score | null
  stress: Score | null
  well: string
  missed: string
  why: Reason | null
  things: Thing[]
  tomorrow: string
  /** Wall clock time of printing. Null while the check-in is unfinished. */
  printed: string | null
  /** Local identity of this printing, absent from older records and backups. */
  receiptId?: string
  /** Last question in an unfinished check-in. Older records have no bookmark. */
  question?: import('./questions.ts').Step
}

/** The first two answers. */
export interface Me { key: 'me'; name: string; things: string[] }

/** Characters, as the browser counts them. No box cuts at these: a longer text stays whole, and the page asks for a shorter one. */
export const LIMITS = { long: 10_000, short: 140, thing: 40, name: 30, things: 3 } as const

export const blankDay = (day: Day): DayRecord => ({ day, mood: null, energy: null, focus: null, stress: null, well: '', missed: '', why: null, things: [], tomorrow: '', printed: null })
export const blankMe = (): Me => ({ key: 'me', name: '', things: ['', '', ''] })

/** Whether a first answer is too long to be saved. */
export const longMe = (m: Me): boolean => m.name.length > LIMITS.name || m.things.some((t) => t.length > LIMITS.thing)

export const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)
