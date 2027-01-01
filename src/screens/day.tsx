import { useEffect, useMemo, useState, type MouseEvent } from 'react'
import { calendarDay, choices, longDay, shift, weekday } from '../rules/day.ts'
import { ASK, firstOpen, thingsFor, tooLong } from '../rules/questions.ts'
import { receiptOf } from '../rules/receipt.ts'
import { blankDay, LIMITS, type DayRecord } from '../rules/record.ts'
import { picture, prepare, type Picture } from '../slip/picture.ts'
import { Slip } from '../slip/slip.tsx'
import { remove } from '../store/db.ts'
import { Button, Dialog, FileNote, Line, Link, stopAtLong, Text } from '../ui/bits.tsx'
import { useEditor } from '../ui/edit.tsx'
import { hand } from '../ui/files.ts'
import { go } from '../ui/router.ts'
import { get, saved, say, tick, useApp } from '../ui/state.ts'
import { Numbers, Reasons, Things } from './answers.tsx'

/** The day whose receipt was printed a moment ago, so it is fed out once. */
export const fresh: { day: string | null } = { day: null }

/** The long date, with the month and the number kept on one line. */
const tied = (day: string, now: Date) => longDay(day, calendarDay(now)).replace(/ (?=\d)/, '\u00a0')

export const resume = (d: DayRecord) => `/check-in/${d.day}/${firstOpen(d, thingsFor(get().all?.me?.things ?? [], d.things))}`

/** One saved day, finished or not, with everything that can be done to it. */
function DayView({ record }: { record: DayRecord }) {
  const { all, now } = useApp()
  const [asking, setAsking] = useState<DayRecord | null>(null)
  const [isFresh] = useState(() => fresh.day === record.day)
  useEffect(() => { fresh.day = null }, [])
  const name = tied(record.day, now)
  const owner = all!.me?.name ?? ''
  const receipt = useMemo(() => receiptOf(record, owner), [record, owner])
  const [plan, setPlan] = useState<{ source: typeof receipt; image: Picture | null }>()
  useEffect(() => {
    if (!record.printed) return
    let current = true
    const ready = (image: Picture | null) => { if (current) setPlan({ source: receipt, image }) }
    void prepare(receipt).then(ready, () => ready(null))
    return () => { current = false }
  }, [receipt, record.printed])
  const image = plan?.source === receipt ? plan.image : undefined
  const [message, report] = useState('')
  const what = record.printed ? 'receipt' : 'check-in'

  const savePicture = async () => {
    if (!image) return
    report('')
    try { report(await hand(await picture(image), `receipt-${record.day}.png`, true)) } catch { report('Couldn’t prepare or request this picture. Try a screenshot.') }
  }
  const destroy = async (seen: DayRecord) => {
    setAsking(null)
    try {
      const gone = await remove(seen)
      await saved()
      if (!gone) { say('Not deleted. It was changed in another tab, so look at it again first.'); return }
      say(`Deleted the ${what} for ${name}`)
      go('/', { replace: true })
    } catch { say('Couldn’t confirm the deletion. Check the diary before trying again.') }
  }

  return (
    <>
      {record.printed ? <Slip receipt={receipt} fresh={isFresh} /> : <p>Not finished yet.</p>}
      <div className={record.printed ? 'acts mid bar' : 'acts mid'}>
        {record.printed && message && <FileNote message={message} />}
        {image?.shortened && <p className="hint">Long answers will be shortened in the picture only.</p>}
        {image === null && <p>Couldn’t prepare the picture. Try a screenshot.</p>}
        {record.printed ? <Button look="main" disabled={!image} onClick={() => void savePicture()}>Save picture</Button> : <Button look="main" onClick={() => go(resume(record))}>Continue</Button>}
        {record.printed && <Button onClick={() => go(`/edit/${record.day}`)}>Edit</Button>}
        <Button look="quiet" onClick={() => setAsking(record)}>Delete</Button>
      </div>
      {asking && (
        <Dialog title={`Delete the ${what} for ${name}?`} onClose={() => setAsking(null)}>
          <p>This can’t be undone.</p>
          <div className="acts"><Button look="main" onClick={() => setAsking(null)}>Keep it</Button><Button look="danger" onClick={() => void destroy(asking)}>Delete</Button></div>
        </Dialog>
      )}
    </>
  )
}

export function Today() {
  const { all, now } = useApp()
  const { day, other, late } = choices(now)
  // Today may still show yesterday until the next minute tick. If the new day already has a
  // draft or receipt, let Today show it instead of opening a blank check-in over it.
  const checkIn = () => {
    tick()
    const current = choices(get().now).day
    if (!all!.days[current]) go(`/check-in/${current}/1`)
  }
  // The same for the link. On a page left open overnight, "yesterday" is the evening it still shows.
  const checkOther = (e: MouseEvent) => {
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    tick()
    // A check-in that was started before opens however old it is, as it does from Receipts.
    if (second) { go(resume(second)); return }
    const current = choices(get().now)
    const meant = late || current.late ? other : current.other
    const saved = all!.days[meant]
    if (meant !== current.day && meant !== current.other) { say('That day can no longer be added. This page now shows the days that can.'); return }
    if (!saved) go(`/check-in/${meant}/1`)
    else if (!saved.printed) go(resume(saved))
  }
  const record = all!.days[day]
  const note = all!.days[shift(day, -1)]?.tomorrow.trim()
  const second = all!.days[other]
  // Once today has its receipt, the day before is not brought up again.
  const offer = !second?.printed && (late || !record?.printed)
  // Said the same whether or not days are missing, but not to somebody who has only just begun.
  const older = Object.keys(all!.days).some((d) => d < day && d < other)
  return (
    <main id="main" className="today">
      {/* The receipt itself carries the date. */}
      <h1 className={record?.printed ? 'hide' : ''}>{tied(day, now)}</h1>
      {!record?.printed && note && <p className="note"><span>From the night before</span><q dir="auto">{note}</q></p>}
      {record ? <DayView key={day} record={record} /> : <div className="acts"><Button look="main" onClick={checkIn}>Check in</Button></div>}
      {offer && <p className="other"><Link to={second ? resume(second) : `/check-in/${other}/1`} onClick={checkOther}>{second ? 'Continue' : 'Check in for'} {late ? weekday(other) : 'yesterday'}</Link>{older && <small>Older days can’t be added.</small>}</p>}
    </main>
  )
}

export function OneDay({ record }: { record: DayRecord }) {
  const { now } = useApp()
  return (
    <main id="main" className="today">
      <h1 className={record.printed ? 'hide' : ''}>{tied(record.day, now)}</h1>
      <DayView key={record.day} record={record} />
    </main>
  )
}

const SHORTER = 'Not saved yet. Make it shorter to save it.'

export function Edit({ day }: { day: string }) {
  const { all, now } = useApp()
  const { editor, draft, set, save, dialogs } = useEditor<DayRecord>(blankDay(day), all!.days[day] ?? null, { auto: false, kept: () => leave(true) })
  const things = thingsFor(all!.me?.things ?? [], draft.things)
  const limit = (field: 'well' | 'missed' | 'tomorrow') =>
    editor.unchanged(field) ? Infinity : field === 'tomorrow' ? LIMITS.short : LIMITS.long
  const done = async () => {
    if (editor.shorten) { stopAtLong(); return }
    const changed = editor.dirty
    if (await save()) leave(changed)
  }
  const leave = (changed: boolean) => {
    if (changed) say('Changes saved')
    if (history.state?.n > 0) history.back()
    else go(`/receipt/${day}`, { replace: true })
  }
  return (
    <main id="main">
      <form className="ask all" onSubmit={(e) => { e.preventDefault(); void done() }}>
        <h1>Edit {tied(day, now)}</h1>
        {(['well', 'missed', 'tomorrow'] as const).map(key => editor.unchanged(key) && tooLong(draft, key) && (
          <p className="hint" key={key}>“{ASK[key]}” is over the limit. You can leave it as it is and save other changes.</p>
        ))}
        <section><h2>{ASK.numbers}</h2><Numbers draft={draft} set={set} /></section>
        <Text label={ASK.well} value={draft.well} max={limit('well')} then={SHORTER} onText={(well) => set({ well })} />
        <section><Text label={ASK.missed} value={draft.missed} max={limit('missed')} then={SHORTER} onText={(missed) => set({ missed })} /><Reasons draft={draft} set={set} /></section>
        {things.length > 0 && <section><h2>{ASK.things}</h2><Things names={things} draft={draft} set={set} /></section>}
        <Line label={ASK.tomorrow} value={draft.tomorrow} max={limit('tomorrow')} then={SHORTER} onText={(tomorrow) => set({ tomorrow })} />
        <div className="acts"><Button look="main" type="submit">Save changes</Button><Button look="quiet" onClick={() => go(`/receipt/${day}`)}>Cancel</Button></div>
      </form>
      {dialogs}
    </main>
  )
}
