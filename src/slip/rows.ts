import type { Receipt } from '../rules/receipt.ts'

/** The printed lines of a receipt, top to bottom. The page and the picture are both made from this one list, so they can't differ. */
export type Row =
  | { kind: 'title' | 'center' | 'head' | 'text'; text: string }
  | { kind: 'pair' | 'total' | 'why'; left: string; right: string }
  | { kind: 'rule' }
  | { kind: 'bars'; day: string }

export function rowsOf(r: Receipt): Row[] {
  const rule: Row = { kind: 'rule' }
  const part = (head: string, body: Row[]): Row[] => (body.length ? [rule, { kind: 'head', text: head }, ...body] : [])
  const text = (t: string): Row => ({ kind: 'text', text: t })
  const pair = (left: string, right: string): Row => ({ kind: 'pair', left, right })
  return [
    { kind: 'title', text: 'Receipt' },
    { kind: 'center', text: r.date },
    ...(r.name ? [pair(r.name, r.time)] : r.time ? [{ kind: 'center' as const, text: r.time }] : []),
    ...(r.scores.length ? [rule, ...r.scores.map((s) => pair(s.label, `${s.word ? `${s.word}, ` : ''}${s.value} / 5`))] : []),
    ...part('Went well', r.well.map(text)),
    ...part('Missed', [...r.missed.map(text), ...(r.why ? [{ kind: 'why' as const, left: r.missed.length > 1 ? 'Why, for all' : 'Why', right: r.why }] : [])]),
    ...(r.things.length ? [rule, ...r.things.map((t) => pair(t.label, t.answer))] : []),
    ...part('For tomorrow', r.tomorrow ? [text(r.tomorrow)] : []),
    ...(r.blank ? [rule, { kind: 'center' as const, text: 'Nothing written down' }] : []),
    rule,
    { kind: 'total', left: 'Total', right: r.total },
    rule,
    { kind: 'center', text: r.closing },
    { kind: 'bars', day: r.day },
  ]
}
