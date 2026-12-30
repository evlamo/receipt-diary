import { bars } from '../rules/barcode.ts'
import { fullDay } from '../rules/day.ts'
import type { Receipt } from '../rules/receipt.ts'
import { rowsOf, type Row } from './rows.ts'
import './slip.css'

export function Bars({ day }: { day: string }) {
  const code = bars(day)
  const runs = [...code.matchAll(/1+/g)].map((m) => `M${m.index} 0h${m[0].length}v1h-${m[0].length}z`).join('')
  return <svg className="bars" viewBox={`0 0 ${code.length} 1`} preserveAspectRatio="none" aria-hidden="true"><path d={runs} /></svg>
}

function Line({ row }: { row: Row }) {
  switch (row.kind) {
    case 'rule': return <hr />
    case 'bars': return <Bars day={row.day} />
    case 'pair': case 'total': case 'why': return <p className={row.kind}><span dir="auto">{row.left}</span> <span>{row.right}</span></p>
    case 'title': return <p className="title">{row.text}</p>
    default: return <p className={row.kind} dir="auto">{row.text}</p>
  }
}

/** One day as a till slip. `fresh` feeds it out of the printer once. */
export function Slip({ receipt, fresh = false }: { receipt: Receipt; fresh?: boolean }) {
  return (
    <article className={fresh ? 'slip fresh' : 'slip'} aria-label={`Receipt for ${fullDay(receipt.day)}`}>
      <div className="paper">{rowsOf(receipt).map((row, i) => <Line key={i} row={row} />)}</div>
    </article>
  )
}
