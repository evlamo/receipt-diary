/** A calendar day where the person is, as YYYY-MM-DD. It is never turned into a moment, so time zones can't move it. */
export type Day = string

/** Until this hour, a check-in belongs to the day before. */
export const LATE_UNTIL = 4

const two = (n: number) => String(n).padStart(2, '0')
const utc = (day: Day) => new Date(`${day}T00:00:00Z`)

/** The day on the device's calendar right now. */
export const calendarDay = (now: Date): Day => `${String(now.getFullYear()).padStart(4, '0')}-${two(now.getMonth() + 1)}-${two(now.getDate())}`

export function shift(day: Day, by: number): Day {
  const d = utc(day)
  d.setUTCDate(d.getUTCDate() + by)
  return d.toISOString().slice(0, 10)
}

/** The day a check-in belongs to now, and the one other day it could be for. */
export function choices(now: Date): { day: Day; other: Day; late: boolean } {
  const today = calendarDay(now)
  const before = shift(today, -1)
  const late = now.getHours() < LATE_UNTIL
  return late ? { day: before, other: today, late } : { day: today, other: before, late }
}

export function isDay(v: unknown): v is Day {
  if (typeof v !== 'string' || !/^[12]\d{3}-\d{2}-\d{2}$/.test(v)) return false
  const d = utc(v)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v
}

/** Date and time on the wall clock, to the minute: YYYY-MM-DDTHH:MM. */
export const stamp = (now: Date): string => `${calendarDay(now)}T${two(now.getHours())}:${two(now.getMinutes())}`
export const isStamp = (v: unknown): v is string => typeof v === 'string' && isDay(v.slice(0, 10)) && /^T([01]\d|2[0-3]):[0-5]\d$/.test(v.slice(10))

const words = (day: Day, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-US', { ...o, timeZone: 'UTC' }).format(utc(day))
/** The year is left out only when it is this year. */
const year = (day: Day, today: Day) => (day.slice(0, 4) === today.slice(0, 4) ? {} : { year: 'numeric' as const })

export const longDay = (day: Day, today: Day): string => words(day, { weekday: 'long', month: 'long', day: 'numeric', ...year(day, today) })
export const shortDay = (day: Day, today: Day): string => words(day, { weekday: 'short', month: 'short', day: 'numeric', ...year(day, today) })
export const fullDay = (day: Day): string => words(day, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
export const weekday = (day: Day): string => words(day, { weekday: 'long' })
export const monthOf = (day: Day): string => words(day, { month: 'long', year: 'numeric' })

/** When a receipt was printed. The date is named only when it is not the day of the receipt. */
export function printedAt(day: Day, at: string): string {
  const [on, time] = at.split('T') as [Day, string]
  const hour = Number(time.slice(0, 2))
  const clock = `${hour % 12 || 12}:${time.slice(3)} ${hour < 12 ? 'AM' : 'PM'}`
  return on === day ? clock : `${words(on, { month: 'short', day: 'numeric' })}, ${clock}`
}

export const monday = (day: Day): Day => shift(day, -((utc(day).getUTCDay() + 6) % 7))
export const weekDays = (start: Day): Day[] => Array.from({ length: 7 }, (_, i) => shift(start, i))
