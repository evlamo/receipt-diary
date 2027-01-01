import { bars } from '../rules/barcode.ts'
import type { Receipt } from '../rules/receipt.ts'
import { rowsOf, type Row } from './rows.ts'

const WIDTH = 1080
/** Keep the type at full size, even at the height limit. */
const TALLEST = 14_000

const INK = '#1d1f24'
const PAPER = '#fdfdfb'
const DESK = '#dfe3e6'
const EDGE = 72
const PAD = 78
const TOOTH = 26
const LEFT = EDGE + PAD
const RIGHT = WIDTH - LEFT
const INNER = RIGHT - LEFT
/** Dashes and gaps that fill the line exactly, so it ends on a whole dash. */
const DASHES = 23
const DASH = [(INNER / (DASHES * 1.6 - 0.6)), (INNER / (DASHES * 1.6 - 0.6)) * 0.6]
const SIZE = { title: 128, center: 48, head: 48, text: 48, pair: 48, why: 48, total: 88 } as const
const font = (size: number) => `400 ${size}px "Share Tech Mono", ui-monospace, Menlo, monospace`

/** Breaks a line at spaces, and inside a word only when the word alone is too long. */
export function wrap(text: string, width: number, measure: (s: string) => number): string[] {
  const out: string[] = []
  let line = ''
  for (const word of text.split(/(?<=\s)/)) {
    if (measure((line + word).trimEnd()) <= width) { line += word; continue }
    if (line) out.push(line.trimEnd())
    line = ''
    for (const { segment } of new Intl.Segmenter().segment(word)) {
      if (line && measure((line + segment).trimEnd()) > width) { out.push(line); line = '' }
      line += segment
    }
  }
  if (line.trim() || !out.length) out.push(line.trimEnd())
  return out
}

/** Whether the first letter of a line belongs to a script written from right to left, as `dir="auto"` decides on the page. */
const rtl = (text: string) => /[\p{Script=Hebrew}\p{Script=Arabic}\p{Script=Syriac}\p{Script=Thaana}\p{Script=Nko}]/u.test(/\p{L}/u.exec(text)?.[0] ?? '')

/** Goes through the receipt once. Without `paint` it only measures. */
function lay(c: CanvasRenderingContext2D, rows: Row[], paint: boolean): number {
  let y = EDGE + 92
  const put = (text: string, x: number, align: CanvasTextAlign, at = y) => { if (paint) { c.textAlign = align; c.fillText(text, x, at) } }
  const block = (text: string, size: number, x: number, width: number, align: CanvasTextAlign) => {
    c.font = font(size)
    c.direction = rtl(text) ? 'rtl' : 'ltr'
    for (const l of wrap(text, width, (s) => c.measureText(s).width)) { y += size * 1.38; put(l, x, align, y - size * 0.38) }
  }
  rows.forEach((row, i, all) => {
    switch (row.kind) {
      case 'title': block(row.text.toUpperCase(), SIZE.title, WIDTH / 2, INNER, 'center'); y -= 14; break
      case 'center': block(row.text, SIZE.center, WIDTH / 2, INNER, 'center'); break
      case 'head': block(row.text.toUpperCase(), SIZE.head, LEFT, INNER, 'left'); y += 4; break
      case 'text': block(row.text, SIZE.text, LEFT + 48, INNER - 48, 'left'); break
      case 'rule':
        y += 32
        if (paint) { c.setLineDash(DASH); c.lineWidth = 5; c.beginPath(); c.moveTo(LEFT, y); c.lineTo(RIGHT, y); c.stroke() }
        y += 28
        break
      case 'pair': case 'why': case 'total': {
        if (all[i - 1]?.kind === 'center') y += 32
        const size = SIZE[row.kind]
        const inset = row.kind === 'why' ? 48 : 0
        const [left, right] = row.kind === 'total' ? [row.left.toUpperCase(), row.right.toUpperCase()] : [row.left, row.right]
        c.font = font(size)
        c.direction = 'ltr'
        put(right, RIGHT, 'right', y + size)
        block(left, size, LEFT + inset, INNER - inset - c.measureText(right).width - 46, 'left')
        break
      }
      case 'bars': {
        const code = bars(row.day)
        const unit = Math.floor((INNER * 0.78) / code.length)
        const x = Math.round((WIDTH - unit * code.length) / 2)
        y += 48
        if (paint) for (const m of code.matchAll(/1+/g)) c.fillRect(x + m.index * unit, y, m[0].length * unit, 156)
        y += 156
      }
    }
  })
  return y + 104 + EDGE
}

function paper(c: CanvasRenderingContext2D, height: number): void {
  const [l, r, t, b] = [EDGE, WIDTH - EDGE, EDGE, height - EDGE]
  const teeth = Math.round((r - l) / TOOTH)
  const step = (r - l) / teeth
  c.beginPath()
  c.moveTo(l, t + step / 2)
  for (let i = 0; i < teeth; i++) { c.lineTo(l + (i + 0.5) * step, t); c.lineTo(l + (i + 1) * step, t + step / 2) }
  c.lineTo(r, b - step / 2)
  for (let i = teeth; i > 0; i--) { c.lineTo(l + (i - 0.5) * step, b); c.lineTo(l + (i - 1) * step, b - step / 2) }
  c.closePath()
  c.save()
  c.shadowColor = 'rgb(20 24 30 / .22)'
  c.shadowBlur = 44
  c.shadowOffsetY = 14
  c.fillStyle = PAPER
  c.fill()
  c.restore()
}

/** Measure before enabling Save picture. Never shorten the receipt on the page. */
export async function prepare(r: Receipt) {
  await document.fonts.load(font(48), 'Aé')
  const c = document.createElement('canvas').getContext('2d')
  if (!c) throw new Error('no canvas')
  const rows = rowsOf(r)
  const height = Math.ceil(lay(c, rows, false))
  if (height <= TALLEST) return { rows, height, shortened: false }

  // Group wrapped lines by answer. Give short answers all their space first.
  const parts: Row[][] = []
  let answer: Row[] | undefined
  c.font = font(SIZE.text)
  for (const row of rows) {
    if (row.kind !== 'text') { answer = undefined; parts.push([row]); continue }
    if (!answer) { answer = []; parts.push(answer) }
    c.direction = rtl(row.text) ? 'rtl' : 'ltr'
    for (const text of wrap(row.text, INNER - 48, s => c.measureText(s).width)) answer.push({ kind: 'text', text })
  }
  parts.splice(2, 0, [{ kind: 'center', text: 'Long answers shortened' }])
  const answers = parts.filter(p => p[0]?.kind === 'text')
  const fixed = () => lay(c, parts.filter(p => !answers.includes(p)).flat(), false)
  const space = () => Math.floor((TALLEST - fixed()) / (SIZE.text * 1.38))
  // An old file may have many more personal things than the three in Settings.
  while (space() < answers.length) {
    const last = parts.findLastIndex(p => p[0]?.kind === 'pair')
    if (last < 0) throw new Error('no space')
    parts.splice(last, 1)
  }
  let left = space()
  answers.sort((a, b) => a.length - b.length).forEach((lines, i) => {
    const limit = Math.floor(left / (answers.length - i))
    if (lines.length > limit) lines.splice(limit - 1, lines.length, { kind: 'text', text: '…' })
    left -= lines.length
  })
  const short = parts.flat()
  return { rows: short, height: Math.ceil(lay(c, short, false)), shortened: true }
}

export type Picture = Awaited<ReturnType<typeof prepare>>

export async function picture({ rows, height }: Picture): Promise<Blob> {
  if (height > TALLEST) throw new Error('picture too tall')
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = height
  const c = canvas.getContext('2d')
  if (!c) throw new Error('no canvas')
  c.fillStyle = DESK
  c.fillRect(0, 0, WIDTH, height)
  paper(c, height)
  c.fillStyle = c.strokeStyle = INK
  lay(c, rows, true)
  const blob = await new Promise<Blob | null>((ok) => { canvas.toBlob(ok, 'image/png') })
  if (!blob) throw new Error('no picture')
  return blob
}
