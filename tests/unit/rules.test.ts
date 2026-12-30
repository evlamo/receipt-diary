import { expect, test } from 'vitest'
import { bars } from '../../src/rules/barcode.ts'
import { blankDay, LIMITS, type DayRecord } from '../../src/rules/record.ts'
import { firstOpen, stepsFor, thingsFor, tooLong } from '../../src/rules/questions.ts'
import { lines, receiptOf } from '../../src/rules/receipt.ts'
import { weekOf } from '../../src/rules/week.ts'

const day = (change: Partial<DayRecord> = {}): DayRecord => ({ ...blankDay('2026-12-29'), printed: '2026-12-29T21:41', ...change })
const good = day({ mood: 5, energy: 4, focus: 4, stress: 1, well: 'Long walk before work\nFinished the slides' })
const bad = day({ mood: 1, energy: 1, focus: 1, stress: 5, missed: 'Everything', why: 'tired' })

test('the receipt repeats the person’s own words, one thing per line', () => {
  expect(lines('  Long walk \n\n\n Finished the slides\n')).toEqual(['Long walk', 'Finished the slides'])
  const r = receiptOf(day({ well: 'walked,  slowly <b>', missed: 'Dentist', why: 'put-off', tomorrow: ' Call at 9 ' }), 'Sam')
  expect(r.well).toEqual(['walked,  slowly <b>'])
  expect(r.missed).toEqual(['Dentist'])
  expect(r.why).toBe('Put it off')
  expect(r.tomorrow).toBe('Call at 9')
  expect(r.name).toBe('Sam')
  expect(r.date).toBe('Tuesday, December 29, 2026')
  expect(r.time).toBe('9:41 PM')
})

test('a bad day ends exactly like a good one', () => {
  const [a, b] = [receiptOf(good, ''), receiptOf(bad, '')]
  expect(a.total).toBe('1 day')
  expect(b.total).toBe(a.total)
  expect(b.closing).toBe(a.closing)
  expect(b.closing).toBe('Nothing owed for this day')
})

test('parts that were skipped are left out, and nothing is made up for them', () => {
  const r = receiptOf(day({ mood: 3 }), '')
  expect(r.scores).toEqual([{ label: 'Mood', value: 3 }])
  expect([r.well, r.missed, r.things, r.why, r.tomorrow]).toEqual([[], [], [], null, ''])
  expect(r.blank).toBe(false)
  expect(receiptOf(day({ well: ' \n ' }), '').blank).toBe(true)
  expect(receiptOf(day(), '').closing).toBe('Nothing owed for this day')
})

test('a reason without a miss is still kept', () => {
  const r = receiptOf(day({ why: 'other' }), '')
  expect(r.why).toBe('Something else')
  expect(r.blank).toBe(false)
})

test('the person’s own things are asked only when there are any', () => {
  expect(stepsFor([])).toEqual(['numbers', 'well', 'missed', 'tomorrow'])
  expect(stepsFor(['Guitar'])).toEqual(['numbers', 'well', 'missed', 'things', 'tomorrow'])
})

test('things to ask are trimmed, without blanks or doubles, and an answered one stays after Settings change', () => {
  expect(thingsFor([' Guitar ', '', 'Guitar'], [])).toEqual(['Guitar'])
  expect(thingsFor(['Read'], [{ label: 'Guitar', answer: 'partly' }])).toEqual(['Guitar', 'Read'])
  expect(receiptOf(day({ things: [{ label: 'Guitar', answer: 'no' }] }), '').things).toEqual([{ label: 'Guitar', answer: 'Not today' }])
})

test('a check-in goes on after the last question that was answered', () => {
  const none = blankDay('2026-12-29')
  expect(firstOpen(none, [])).toBe(1)
  expect(firstOpen({ ...none, mood: 3 }, [])).toBe(2)
  expect(firstOpen({ ...none, mood: 3, missed: 'x' }, ['Guitar'])).toBe(4)
  expect(firstOpen({ ...none, tomorrow: 'x' }, ['Guitar'])).toBe(5)
})

test('the barcode holds the date in Code 39', () => {
  const code = bars('2026-12-29')
  expect(code).toMatch(/^[01]+$/)
  // Ten characters of twelve units, with a gap between them.
  expect(code).toHaveLength(10 * 12 + 9)
  expect(code.startsWith('100101101101')).toBe(true)
  expect(code.endsWith('100101101101')).toBe(true)
  expect(bars('2026-12-28')).not.toBe(code)
})

test('a week states what the receipts say, and nothing about the days without one', () => {
  const w = weekOf('2026-12-28', {
    '2026-12-27': day({ day: '2026-12-27', mood: 1 }),
    '2026-12-29': day({ mood: 4, well: 'Walk\nSlides', things: [{ label: 'Guitar', answer: 'yes' }] }),
    '2026-12-30': { ...day({ day: '2026-12-30', mood: 2 }), printed: null },
    '2026-12-31': day({ day: '2026-12-31', missed: 'Dentist', why: 'tired', things: [{ label: 'Guitar', answer: 'no' }, { label: 'Read', answer: 'partly' }] }),
    '2027-01-01': day({ day: '2027-01-01', why: 'tired' }),
  })
  expect(w.count).toBe(3)
  expect(w.scores[0]).toEqual({ label: 'Mood', values: [null, 4, null, null, null, null, null] })
  expect(w.well).toEqual([{ day: '2026-12-29', text: 'Walk' }, { day: '2026-12-29', text: 'Slides' }])
  expect(w.missed).toEqual([{ day: '2026-12-31', text: 'Dentist' }])
  expect(w.why).toEqual([{ label: 'Tired', times: 2 }])
  expect(w.things).toEqual([{ label: 'Guitar', yes: 1, partly: 0, no: 1 }, { label: 'Read', yes: 0, partly: 1, no: 0 }])
  expect(Object.keys(w).sort()).toEqual(['count', 'days', 'missed', 'scores', 'things', 'well', 'why'])
})

test('an answer that is too long is the first one to go back to', () => {
  const d = { ...blankDay('2026-12-29'), mood: 3 as const, well: 'x'.repeat(LIMITS.long + 1), missed: 'x', tomorrow: 'x' }
  expect(tooLong(d, 'well')).toBe(true)
  expect(tooLong({ ...d, well: 'x'.repeat(LIMITS.long) }, 'well')).toBe(false)
  expect(firstOpen(d, ['Guitar'])).toBe(2)
  expect(firstOpen({ ...d, well: '', tomorrow: 'x'.repeat(LIMITS.short + 1) }, ['Guitar'])).toBe(5)
})

test('one evening of writing fits in one answer', () => {
  // Ten minutes of steady talk, at 150 words a minute and 6 characters a word.
  expect(LIMITS.long).toBeGreaterThanOrEqual(10 * 150 * 6)
})

test('stress carries a word, so that 5 is not read as a good score', () => {
  expect(receiptOf(day({ mood: 5, stress: 5 }), '').scores).toEqual([{ label: 'Mood', value: 5 }, { label: 'Stress', value: 5, word: 'very high' }])
})
