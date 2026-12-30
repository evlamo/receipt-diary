import { expect, test } from 'vitest'
import { blankDay } from '../../src/rules/record.ts'
import { receiptOf } from '../../src/rules/receipt.ts'
import { wrap } from '../../src/slip/picture.ts'
import { rowsOf } from '../../src/slip/rows.ts'

const measure = (s: string) => [...new Intl.Segmenter().segment(s)].length
const kinds = (d: Parameters<typeof receiptOf>[0]) => rowsOf(receiptOf(d, '')).map((r) => r.kind)

test('the picture breaks lines without losing a letter', () => {
  expect(wrap('Long walk before work', 10, measure)).toEqual(['Long walk', 'before', 'work'])
  expect(wrap('abcdefghijkl', 5, measure)).toEqual(['abcde', 'fghij', 'kl'])
  expect(wrap('ab 👩‍👩‍👧👩‍👩‍👧👩‍👩‍👧👩‍👩‍👧', 3, measure)).toEqual(['ab', '👩‍👩‍👧👩‍👩‍👧👩‍👩‍👧', '👩‍👩‍👧'])
  expect(wrap('', 5, measure)).toEqual([''])
  const text = 'one two  three aaaaaaaaaaaaaaaaaaaaaaaa four'
  expect(wrap(text, 7, measure).join('').replaceAll(' ', '')).toBe(text.replaceAll(' ', ''))
})

test('every receipt ends with the same lines', () => {
  const end = (d: Parameters<typeof receiptOf>[0]) => rowsOf(receiptOf(d, 'Sam')).slice(-4, -1)
  const empty = blankDay('2026-12-29')
  expect(end({ ...empty, mood: 1, missed: 'All of it' })).toEqual(end({ ...empty, mood: 5, well: 'All of it' }))
  expect(end(empty)).toEqual(end({ ...empty, mood: 5 }))
})

test('empty parts leave no heading and no double rule behind', () => {
  const d = { ...blankDay('2026-12-29'), printed: '2026-12-29T21:00' }
  expect(kinds(d)).toEqual(['title', 'center', 'center', 'rule', 'center', 'rule', 'total', 'rule', 'center', 'bars'])
  expect(kinds({ ...d, tomorrow: 'Call' })).toEqual(['title', 'center', 'center', 'rule', 'head', 'text', 'rule', 'total', 'rule', 'center', 'bars'])
})

test('one reason under several missed things says that it is for all of them', () => {
  const why = (missed: string) => rowsOf(receiptOf({ ...blankDay('2026-12-29'), missed, why: 'tired' }, '')).find((r) => r.kind === 'why')
  expect(why('Laundry')).toEqual({ kind: 'why', left: 'Why', right: 'Tired' })
  expect(why('Laundry\nGroceries')).toEqual({ kind: 'why', left: 'Why, for all', right: 'Tired' })
})
