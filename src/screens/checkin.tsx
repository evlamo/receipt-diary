import { useEffect, useReducer, useRef } from 'react'
import { choices, longDay, calendarDay, stamp } from '../rules/day.ts'
import { answered, ASK, stepsFor, thingsFor, tooLong } from '../rules/questions.ts'
import { blankDay, LIMITS, same, type DayRecord } from '../rules/record.ts'
import { Button, Dialog, Line, stopAtLong, Text, typing } from '../ui/bits.tsx'
import { useEditor } from '../ui/edit.tsx'
import { back, finish, go, openedOn, pickedToday } from '../ui/router.ts'
import { say, tick, useApp } from '../ui/state.ts'
import { Numbers, Reasons, Things } from './answers.tsx'
import { fresh, resume } from './day.tsx'

/** Whether a check-in for this day can be opened: it was started before, or it is today or the other day on offer. */
export const allowed = (day: string, stored: boolean, now: Date): boolean => stored || [choices(now).day, choices(now).other].includes(day)

/** The same break applies before and after the first answer. */
const AWAY = 30 * 60_000

/**
 * Whether the person has to say which day this is for. That is so when they come back on a later day than the one on which
 * they opened it or last said so. Somebody still busy when the clock passes 4:00 is not asked.
 */
function useWhichDay(day: string, written: boolean) {
  const [, look] = useReducer((n: number) => n + 1, 0)
  const opened = useRef(openedOn() ?? (day === choices(new Date()).day || written ? day : choices(new Date()).day))
  const active = useRef(opened.current === choices(new Date()).day ? Date.now() : 0)
  const said = useRef('')
  // Read from the clock each time: what the rest of the page knows of the time may be from yesterday.
  const today = choices(new Date()).day
  const asking = () => {
    const now = new Date()
    const today = choices(now).day
    return day !== today && said.current !== today && opened.current !== today && now.getTime() - active.current >= AWAY
  }
  const latest = useRef(asking)
  latest.current = asking
  useEffect(() => {
    // Not every browser tells a page that it is back. Then the first press or letter asks, and does nothing else.
    const touch = (e: Event) => {
      if ((e.target as Element).closest?.('dialog')) return
      if (latest.current()) { e.preventDefault(); e.stopPropagation(); look() } else active.current = Date.now()
    }
    const kinds = ['keydown', 'beforeinput', 'input', 'click', 'submit'] as const
    for (const k of kinds) addEventListener(k, touch, true)
    return () => { for (const k of kinds) removeEventListener(k, touch, true) }
  }, [])
  const keep = () => { said.current = choices(new Date()).day; active.current = Date.now(); pickedToday(); look() }
  return { asking: asking(), today, keep }
}

export function CheckIn({ day, step }: { day: string; step: number }) {
  const { all, now } = useApp()
  const { editor, draft, set: update, save, dialogs } = useEditor<DayRecord>(blankDay(day), all!.days[day] ?? null, { auto: true })
  const written = !same({ ...draft, question: undefined }, blankDay(day))
  const which = useWhichDay(day, written)
  // Nothing was answered yet, so there is nothing to ask about.
  const stale = which.asking && !written
  useEffect(() => { if (stale) { tick(); go('/', { replace: true }) } }, [stale])
  const { today } = which
  const things = thingsFor(all!.me?.things ?? [], draft.things)
  const steps = stepsFor(things)
  const at = Number.isInteger(step) ? Math.min(Math.max(step, 1), steps.length) : 1
  const asks = steps[at - 1]!
  const last = at === steps.length || !!draft.printed
  const set = (part: Partial<DayRecord>) => update({ ...part, question: asks })
  // Remember moves too, including Back, but don't start a record just by looking.
  const previous = useRef(asks)
  useEffect(() => {
    if (previous.current === asks) return
    previous.current = asks
    if (written && !editor.problem && !draft.printed && draft.question !== asks) {
      editor.set({ question: asks })
      void save()
    }
  }, [asks, draft, editor, save, written])

  const leave = () => finish(day === choices(new Date()).day ? '/' : `/receipt/${day}`)
  // Another tab made the receipt. Changing it is for Edit, which saves only when asked to.
  const printing = useRef(false)
  const done = !!draft.printed && !editor.pending && !printing.current
  useEffect(() => {
    if (!done || editor.pending) return
    if (!editor.printedHere) say('This check-in already has its receipt. To change it, press Edit.')
    leave()
  }, [done, editor])
  const shorten = editor.shorten
  useEffect(() => {
    if (draft.printed && shorten && asks !== shorten && !editor.problem) go(resume(draft), { force: true })
  }, [draft, shorten, asks, editor])

  const next = async () => {
    if (tooLong(draft, asks)) { stopAtLong(); if (!draft.printed) void save(); return }
    if (last && steps.some((s) => tooLong(draft, s))) { if (await save()) go(resume(draft)); return }
    printing.current = last
    if (last && !draft.printed) update({ printed: stamp(new Date()) })
    else if (!last && written) update({ question: steps[at] })
    if (!(await save())) { printing.current = false; return }
    if (last && !editor.draft.printed) {
      printing.current = false
      go(resume(editor.draft))
      return
    }
    if (!last) { go(`/check-in/${day}/${at + 1}`); return }
    // Asks the browser not to clear this page's records when the disk gets full.
    void navigator.storage?.persist?.().catch(() => undefined)
    fresh.day = day
    leave()
  }

  /** The old day stays as it is, unfinished. */
  const other = async () => {
    if (choices(new Date()).day !== today) { tick(); return }
    if (!(await save())) return
    // Do not navigate to a day different from the one named on the button.
    tick()
    const to = today
    const there = all!.days[to]
    go(there ? resume(there) : `/check-in/${to}/1`, { replace: true })
    pickedToday()
  }

  return (
    <main id="main" onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && !e.repeat && !(e.target as Element).closest('dialog')) { e.preventDefault(); void next() } }}>
      <form className="ask" data-question={asks} onSubmit={(e) => { e.preventDefault(); void next() }}>
        <p className="where"><span>{longDay(day, calendarDay(now))}</span><span>{at} of {steps.length}</span></p>
        <h1>{ASK[asks]}</h1>
        {asks === 'numbers' && <Numbers draft={draft} set={set} />}
        {asks === 'well' && <><p className="hint">One thing per line.</p><Text key="well" label={ASK.well} hidden value={draft.well} max={LIMITS.long} focus={typing()} onText={(well) => set({ well })} /></>}
        {asks === 'missed' && <><p className="hint">One thing per line.</p><Text key="missed" label={ASK.missed} hidden value={draft.missed} max={LIMITS.long} focus={typing()} onText={(missed) => set({ missed })} /><Reasons draft={draft} set={set} /></>}
        {asks === 'things' && <Things names={things} draft={draft} set={set} />}
        {asks === 'tomorrow' && <Line key="tomorrow" label={ASK.tomorrow} hidden value={draft.tomorrow} max={LIMITS.short} focus={typing()} onText={(tomorrow) => set({ tomorrow })} />}
        {draft.printed && editor.dirty && !printing.current && !editor.problem && <p className="hint">Not saved yet. Press Get receipt when you’re ready.</p>}
        <div className="acts">
          <Button look="main" type="submit">{last ? 'Get receipt' : answered(draft, asks) ? 'Next' : 'Skip'}</Button>
          <Button look="quiet" onClick={() => (at > 1 ? back(`/check-in/${day}/${at - 1}`) : go('/'))}>{at > 1 ? 'Back' : 'Close'}</Button>
        </div>
      </form>
      {dialogs}
      {which.asking && written && !editor.problem && (
        <Dialog title="Which day is this check-in for?" sudden onClose={() => {}}>
          <p>Whichever day you pick, your answers stay on <span className="date">{longDay(day, today)}.</span></p>
          <div className="acts">
            <Button onClick={which.keep}>Go on with <span className="date">{longDay(day, today)}</span></Button>
            <Button onClick={() => void other()}>{all!.days[today] ? 'Go to' : 'Start'} <span className="date">{longDay(today, today)}</span></Button>
          </div>
        </Dialog>
      )}
    </main>
  )
}
