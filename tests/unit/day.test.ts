import { afterEach, expect, test } from 'vitest'
import { calendarDay, choices, isDay, longDay, monday, printedAt, shift, shortDay, stamp, weekDays } from '../../src/rules/day.ts'

const zone = process.env.TZ
afterEach(() => { process.env.TZ = zone })
/** A moment by the clock on the wall in the current time zone. */
const wall = (s: string) => {
  const [y, m, d, h, min] = s.split(/\D/).map(Number)
  return new Date(y!, m! - 1, d!, h, min)
}

test('the day is the one on the person’s own calendar, wherever they are', () => {
  for (const tz of ['Pacific/Kiritimati', 'Pacific/Pago_Pago', 'America/Los_Angeles', 'Asia/Kathmandu', 'Europe/Berlin', 'UTC']) {
    process.env.TZ = tz
    expect(calendarDay(wall('2026-12-29 23:59')), tz).toBe('2026-12-29')
    expect(calendarDay(wall('2026-12-30 00:00')), tz).toBe('2026-12-30')
    expect(choices(wall('2026-12-29 21:30')).day, tz).toBe('2026-12-29')
  }
})

test('one moment is a different day in different places', () => {
  const moment = new Date('2026-12-30T02:00:00Z')
  process.env.TZ = 'America/Los_Angeles'
  expect(choices(moment).day).toBe('2026-12-29')
  process.env.TZ = 'Asia/Tokyo'
  expect(choices(moment).day).toBe('2026-12-30')
})

test('after midnight and before 4:00, a check-in belongs to the day before, and the new day is on offer', () => {
  expect(choices(wall('2026-12-30 00:00'))).toEqual({ day: '2026-12-29', other: '2026-12-30', late: true })
  expect(choices(wall('2026-12-30 03:59'))).toEqual({ day: '2026-12-29', other: '2026-12-30', late: true })
  expect(choices(wall('2027-01-01 00:20'))).toEqual({ day: '2026-12-31', other: '2027-01-01', late: true })
})

test('from 4:00 on it is today, and yesterday is on offer', () => {
  expect(choices(wall('2026-12-30 04:00'))).toEqual({ day: '2026-12-30', other: '2026-12-29', late: false })
  expect(choices(wall('2026-12-30 23:59'))).toEqual({ day: '2026-12-30', other: '2026-12-29', late: false })
})

test('nights when the clocks change keep the right day', () => {
  process.env.TZ = 'America/New_York'
  // Clocks jump from 2:00 to 3:00 on March 8, and go back from 2:00 to 1:00 on November 1.
  for (const [at, day] of [['2026-03-08 01:30', '2026-03-07'], ['2026-03-08 03:30', '2026-03-07'], ['2026-03-08 04:00', '2026-03-08'], ['2026-11-01 01:30', '2026-10-31'], ['2026-11-01 04:00', '2026-11-01']] as const) expect(choices(wall(at)).day, at).toBe(day)
  // Here midnight itself does not exist on the night of the change.
  process.env.TZ = 'America/Santiago'
  expect(choices(wall('2026-09-06 01:10')).day).toBe('2026-09-05')
  expect(choices(wall('2026-09-06 22:00')).other).toBe('2026-09-05')
})

test('moving by days crosses months, years and leap days', () => {
  expect(shift('2026-12-31', 1)).toBe('2027-01-01')
  expect(shift('2028-03-01', -1)).toBe('2028-02-29')
  expect(shift('2026-03-08', 1)).toBe('2026-03-09')
})

test('a week runs from Monday to Sunday', () => {
  expect(monday('2026-12-28')).toBe('2026-12-28')
  expect(monday('2027-01-03')).toBe('2026-12-28')
  expect(weekDays('2026-12-28')).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03'])
})

test('only real dates are dates', () => {
  for (const d of ['2026-12-29', '2028-02-29']) expect(isDay(d), d).toBe(true)
  for (const d of ['2026-02-29', '2026-13-01', '2026-00-10', '26-12-29', '2026-12-29T10:00', '0000-01-01', '', null, 20261229]) expect(isDay(d), String(d)).toBe(false)
})

test('dates read the same in every time zone, and another year is always named', () => {
  for (const tz of ['Pacific/Kiritimati', 'Pacific/Pago_Pago']) {
    process.env.TZ = tz
    expect(longDay('2026-12-29', '2026-12-30')).toBe('Tuesday, December 29')
    expect(longDay('2026-12-29', '2027-01-01')).toBe('Tuesday, December 29, 2026')
    expect(shortDay('2026-12-29', '2026-12-30')).toBe('Tue, Dec 29')
    expect(shortDay('2026-12-29', '2027-01-01')).toBe('Tue, Dec 29, 2026')
  }
})

test('the time on the receipt is the wall clock, with the date when it is another one', () => {
  expect(stamp(wall('2026-12-29 21:41'))).toBe('2026-12-29T21:41')
  expect(printedAt('2026-12-29', '2026-12-29T21:41')).toBe('9:41 PM')
  expect(printedAt('2026-12-29', '2026-12-30T00:05')).toBe('Dec 30, 12:05 AM')
  expect(printedAt('2026-12-29', '2026-12-29T12:00')).toBe('12:00 PM')
})
