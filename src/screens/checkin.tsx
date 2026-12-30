import { choices, longDay, calendarDay, stamp } from '../rules/day.ts'
import { answered, ASK, stepsFor, thingsFor } from '../rules/questions.ts'
import { blankDay, LIMITS, type DayRecord } from '../rules/record.ts'
import { Button, Line, Text, typing } from '../ui/bits.tsx'
import { useEditor } from '../ui/edit.tsx'
import { back, finish, go } from '../ui/router.ts'
import { useApp } from '../ui/state.ts'
import { Numbers, Reasons, Things } from './answers.tsx'
import { fresh } from './day.tsx'

/** Whether a check-in for this day can be opened: it was started before, or it is today or the other day on offer. */
export const allowed = (day: string, stored: boolean, now: Date): boolean => stored || [choices(now).day, choices(now).other].includes(day)

export function CheckIn({ day, step }: { day: string; step: number }) {
  const { all, now } = useApp()
  const { draft, set, save, dialogs } = useEditor<DayRecord>(blankDay(day), all!.days[day] ?? null, true)
  const things = thingsFor(all!.me?.things ?? [], draft.things)
  const steps = stepsFor(things)
  const at = Math.min(Math.max(step, 1), steps.length)
  const asks = steps[at - 1]!
  const last = at === steps.length

  const next = async () => {
    if (last) set({ printed: stamp(new Date()) })
    if (!(await save())) return
    if (!last) { go(`/check-in/${day}/${at + 1}`); return }
    // Asks the browser not to clear this page's records when the disk gets full.
    void navigator.storage?.persist?.().catch(() => undefined)
    fresh.day = day
    finish(day === choices(new Date()).day ? '/' : `/receipt/${day}`)
  }

  return (
    <main id="main" onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && !e.repeat && !(e.target as Element).closest('dialog')) { e.preventDefault(); void next() } }}>
      <form className="ask" onSubmit={(e) => { e.preventDefault(); void next() }}>
        <p className="where"><span>{longDay(day, calendarDay(now))}</span><span>{at} of {steps.length}</span></p>
        <h1>{ASK[asks]}</h1>
        {asks === 'numbers' && <Numbers draft={draft} set={set} />}
        {asks === 'well' && <><p className="hint">One thing per line.</p><Text key="well" label={ASK.well} hidden value={draft.well} max={LIMITS.long} focus={typing()} onText={(well) => set({ well })} /></>}
        {asks === 'missed' && <><p className="hint">One thing per line.</p><Text key="missed" label={ASK.missed} hidden value={draft.missed} max={LIMITS.long} focus={typing()} onText={(missed) => set({ missed })} /><Reasons draft={draft} set={set} /></>}
        {asks === 'things' && <Things names={things} draft={draft} set={set} />}
        {asks === 'tomorrow' && <Line key="tomorrow" label={ASK.tomorrow} hidden value={draft.tomorrow} max={LIMITS.short} focus={typing()} onText={(tomorrow) => set({ tomorrow })} />}
        <div className="acts">
          <Button look="main" type="submit">{last ? 'Print receipt' : answered(draft, asks) ? 'Next' : 'Skip'}</Button>
          <Button look="quiet" onClick={() => (at > 1 ? back(`/check-in/${day}/${at - 1}`) : go('/'))}>{at > 1 ? 'Back' : 'Close'}</Button>
        </div>
      </form>
      {dialogs}
    </main>
  )
}
