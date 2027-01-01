import { calendarDay, choices, isDay, monday, monthOf, shift, shortDay, weekday } from '../rules/day.ts'
import { lines } from '../rules/receipt.ts'
import type { DayRecord } from '../rules/record.ts'
import { weekOf } from '../rules/week.ts'
import { Link } from '../ui/bits.tsx'
import { useApp } from '../ui/state.ts'

/** The first thing written that day, to know it by. */
const glimpse = (d: DayRecord) => (d.printed ? ([d.well, d.missed, d.tomorrow].flatMap(lines)[0] ?? <em>No words</em>) : <em>Not finished</em>)

export function Receipts() {
  const { all, now } = useApp()
  const today = calendarDay(now)
  const months = new Map<string, string[]>()
  for (const day of Object.keys(all!.days).sort().reverse()) months.set(monthOf(day), [...(months.get(monthOf(day)) ?? []), day])
  return (
    <main id="main">
      <h1>Receipts</h1>
      {!months.size && <p>Your receipts will be here. <Link to="/">Check in</Link> to get the first one.</p>}
      {months.size > 0 && <p className="hint">A new check-in can be for today or the day before, not for older days.</p>}
      {[...months].map(([month, days]) => (
        <section key={month} className="month">
          <h2>{month}</h2>
          <ul>
            {days.map((day) => {
              const d = all!.days[day]!
              return <li key={day}><Link to={`/receipt/${day}`}><b>{shortDay(day, today).replace(/, \d{4}$/, '')}</b><span dir="auto">{glimpse(d)}</span></Link></li>
            })}
          </ul>
        </section>
      ))}
    </main>
  )
}

export function Week({ start }: { start: string | undefined }) {
  const { all, now } = useApp()
  const today = calendarDay(now)
  const current = monday(choices(now).day)
  const from = start && isDay(start) ? monday(start) : current
  const w = weekOf(from, all!.days)
  const earlier = Object.values(all!.days).some((d) => d.printed && d.day < from)
  const later = Object.values(all!.days).some((d) => d.printed && d.day >= shift(from, 7))
  const quotes = (title: string, list: { day: string; text: string }[]) => list.length > 0 && (
    <section><h2>{title}</h2><ul className="quotes">{list.map((q, i) => <li key={i}><span dir="auto">{q.text}</span> <small>{weekday(q.day).slice(0, 3)}</small></li>)}</ul></section>
  )
  const times = (n: number) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`)
  return (
    <main id="main" className="week">
      <h1>{shortDay(from, today).slice(5)} to {shortDay(w.days[6]!, today).slice(5)}</h1>
      <nav aria-label="Weeks" className="weeks">
        {earlier && <Link to={`/week/${shift(from, -7)}`}>Earlier</Link>}
        {(from < current || later) && <Link to={shift(from, 7) === current ? '/week' : `/week/${shift(from, 7)}`}>Later</Link>}
      </nav>
      <p>{w.count === 0 ? 'No receipts in this week.' : w.count === 1 ? '1 receipt' : `${w.count} receipts`}</p>
      {w.scores.some((s) => s.values.some((v) => v !== null)) && (
        <table>
          <caption className="hide">The numbers of each day, from 1 to 5</caption>
          <thead><tr><td />{w.days.map((d) => <th key={d} scope="col"><abbr title={weekday(d)}>{weekday(d).slice(0, 2)}</abbr></th>)}</tr></thead>
          <tbody>{w.scores.map((s) => <tr key={s.label}><th scope="row">{s.label}</th>{s.values.map((v, i) => <td key={i}>{v}</td>)}</tr>)}</tbody>
        </table>
      )}
      {w.scores.some((s) => s.label === 'Stress' && s.values.some((v) => v !== null)) && <p className="hint">For stress, 5 is the hardest.</p>}
      {quotes('Went well', w.well)}
      {quotes('Missed', w.missed)}
      {w.why.length > 0 && <section><h2>Why</h2><ul className="quotes">{w.why.map((y) => <li key={y.label}><span>{y.label}</span> <small>{times(y.times)}</small></li>)}</ul></section>}
      {w.things.map((t) => (
        <section key={t.label}><h2 dir="auto">{t.label}</h2><p>{([['Yes', t.yes], ['Partly', t.partly], ['Not today', t.no]] as const).filter(([, n]) => n).map(([l, n]) => `${l}: ${n === 1 ? '1 day' : `${n} days`}`).join('. ')}</p></section>
      ))}
    </main>
  )
}
