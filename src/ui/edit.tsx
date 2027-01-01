import { useEffect, useReducer, useRef, useState, type ReactNode } from 'react'
import { receiptOf } from '../rules/receipt.ts'
import { ASK, needsShortening } from '../rules/questions.ts'
import { type DayRecord } from '../rules/record.ts'
import { readAll, type Saved } from '../store/db.ts'
import { Editor } from '../store/editor.ts'
import { Slip } from '../slip/slip.tsx'
import { Button, Dialog } from './bits.tsx'
import { go, setGuard } from './router.ts'
import { refresh, saved, say, useApp } from './state.ts'

/** A save comes after a short pause in the typing, and at the latest after the second time, however steady it is. */
const WAIT = 400
const LONGEST = 2000

interface How<T> {
  /** Every change is saved shortly after it is made. */
  auto: boolean
  /** Whether a text is too long to be saved here. Until it is shorter nothing is, and leaving asks first. */
  hold?: (draft: T) => boolean
  /** What happens once the version of this tab was picked and saved. */
  kept?: () => void
}

/** Holds one record while a screen changes it. */
export function useEditor<T extends Saved>(blank: T, stored: T | null, { auto, hold, kept = () => say('Saved') }: How<T>) {
  const [, draw] = useReducer((n: number) => n + 1, 0)
  const [leaving, setLeaving] = useState<string | null>(null)
  const { all } = useApp()
  const empty = !all!.me && !Object.keys(all!.days).length
  const [editor] = useState(() => new Editor<T>(blank, stored))
  if (!empty) editor.expectDiary = true
  editor.hold = hold ?? (() => false)
  const timer = useRef(0)
  const latestBy = useRef(0)
  // A failed print or a pick awaiting a shorter answer needs an explicit retry.
  const saves = () => auto && !('day' in editor.draft && editor.draft.printed) && !hold?.(editor.draft)
  const [typing, setTyping] = useState(false)
  const pause = useRef(0)
  const calm = () => { clearTimeout(timer.current); clearTimeout(latestBy.current); latestBy.current = 0 }

  const save = async (): Promise<boolean> => {
    calm()
    const changed = editor.dirty
    const ok = await editor.save()
    if (changed && (ok || editor.problem?.kind === 'conflict')) await saved()
    return ok && !editor.pending && editor.onChange === draw
  }
  const latest = useRef({ save, saves })
  latest.current = { save, saves }

  useEffect(() => {
    editor.onChange = draw
    const flush = () => { if (latest.current.saves() && editor.dirty && editor.problem?.kind !== 'conflict') void latest.current.save() }
    const hidden = () => { if (document.hidden) flush() }
    const unload = (e: BeforeUnloadEvent) => { if (editor.pending) { flush(); e.preventDefault() } }
    document.addEventListener('visibilitychange', hidden)
    addEventListener('beforeunload', unload)
    // Leaving a box saves it at once, so a backup made right after typing has the last word in it.
    document.addEventListener('focusout', flush)
    setGuard((to) => {
      if (!editor.pending) return true
      if (editor.problem?.kind === 'conflict') { setLeaving(to); return false }
      if (latest.current.saves()) void latest.current.save().then((ok) => { if (ok && !editor.pending) go(to); else setLeaving(to) })
      else setLeaving(to)
      return false
    })
    return () => {
      calm()
      clearTimeout(pause.current)
      document.removeEventListener('visibilitychange', hidden)
      removeEventListener('beforeunload', unload)
      document.removeEventListener('focusout', flush)
      setGuard(null)
      editor.onChange = () => {}
    }
  }, [editor])
  useEffect(() => { editor.sync(stored, empty) }, [editor, stored, empty])

  const set = (part: Partial<T>) => {
    // Don't let a dialog take the keyboard in the middle of a word.
    if (auto && ('well' in part || 'missed' in part || 'tomorrow' in part)) {
      clearTimeout(pause.current)
      setTyping(true)
      pause.current = window.setTimeout(() => setTyping(false), WAIT)
    }
    editor.set(part)
    clearTimeout(timer.current)
    if (!saves()) { calm(); return }
    timer.current = window.setTimeout(() => void latest.current.save(), WAIT)
    latestBy.current ||= window.setTimeout(() => void latest.current.save(), LONGEST)
  }
  /** The two versions were settled. Whoever was on the way out goes on. */
  const settled = (after: () => void) => { if (leaving === null) after(); else { setLeaving(null); go(leaving, { force: true }) } }
  const mine = async () => {
    if (!(await editor.keepMine())) { setLeaving(null); return }
    await saved()
    if (!editor.pending && editor.onChange === draw) settled(kept)
  }
  const theirs = async () => {
    const choice = editor.problem
    if (choice?.kind !== 'conflict') return
    // Don't discard our draft for a copy that has itself gone away.
    try {
      const records = await readAll()
      if (editor.problem !== choice || editor.onChange !== draw) return
      const current = 'day' in editor.draft ? records.days[editor.draft.day] ?? null : records.me
      if (!(await editor.takeTheirs(current as T | null))) return
    } catch { await refresh(); return }
    calm()
    await saved()
    if (!choice.theirs) go('/', { replace: true, force: true })
    else settled(() => {})
  }
  const dialogs = (
    <>
      {!(typing && editor.problem?.kind === 'conflict') && <Trouble editor={editor} again={() => void save()} mine={() => void mine()} theirs={() => void theirs()} />}
      {leaving !== null && editor.problem?.kind !== 'conflict' && (
        <Dialog title="Leave without saving?" onClose={() => setLeaving(null)}>
          <p>Your changes on this page are not saved.</p>
          <div className="acts">
            <Button look="main" onClick={() => setLeaving(null)}>Stay</Button>
            <Button look="danger" onClick={() => { editor.reset(); go(leaving, { force: true }) }}>Leave without saving</Button>
          </div>
        </Dialog>
      )}
    </>
  )
  return { editor, draft: editor.draft, set, save, dialogs }
}

/** Says when something could not be saved, and lets the person decide between two versions. */
function Trouble<T extends Saved>({ editor, again, mine, theirs }: { editor: Editor<T>; again: () => void; mine: () => void; theirs: () => void }) {
  const p = editor.problem
  const versions = useRef<HTMLDivElement>(null)
  const [scroll, setScroll] = useState(false)
  useEffect(() => {
    const pair = versions.current
    if (!pair) return
    const observer = new ResizeObserver(() => setScroll([...pair.querySelectorAll('.preview')].some(e => e.scrollHeight > e.clientHeight)))
    for (const e of pair.querySelectorAll('.preview, .slip')) observer.observe(e)
    return () => observer.disconnect()
  }, [p])
  if (!p) return null
  if (p.kind === 'failed') {
    return <div className="alarm" role="alert"><p><b>Not saved.</b> Your words are still here. Copy them before you close the page.</p><Button onClick={again}>Try again</Button></div>
  }
  const stay = () => {}
  if (!p.theirs) {
    return (
      <Dialog title="This was deleted in another tab" onClose={stay}>
        <p>Keep what’s in this tab or leave it deleted?</p>
        <div className="preview" tabIndex={0}><Show record={editor.draft} /></div>
        <div className="acts"><Button look="main" onClick={mine}>{editor.hold(editor.draft) || ('day' in editor.draft && editor.draft.printed && needsShortening(editor.draft)) ? 'Keep editing' : 'Save it again'}</Button><Button onClick={theirs}>Leave it deleted</Button></div>
      </Dialog>
    )
  }
  const preview = editor.mine
  const long = 'day' in preview && preview.printed && 'day' in p.theirs && needsShortening(preview, p.theirs)
  return (
    <Dialog title={editor.printedHere ? 'Two versions of this receipt' : 'This was changed in another tab'} sudden onClose={stay}>
      <p>{'day' in preview && scroll ? 'Scroll each receipt to compare. ' : ''}Which version do you want to keep? The other one will be deleted.</p>
      {long && <p className="bad">This tab: shorten “{ASK[long]}” before saving.</p>}
      <div className="versions" ref={versions}>
        <Version title="This tab" act="Keep this tab’s" onPick={mine}><Show record={preview} /></Version>
        <Version title={editor.printedHere ? 'Saved receipt' : 'The other tab'} act={editor.printedHere ? 'Keep the saved receipt' : 'Keep the other tab’s'} onPick={theirs}><Show record={p.theirs} /></Version>
      </div>
    </Dialog>
  )
}

const Version = ({ title, act, onPick, children }: { title: string; act: string; onPick: () => void; children: ReactNode }) => (
  <section>
    <h3>{title}</h3>
    <div className="preview" tabIndex={0} role="region" aria-label={title}>{children}</div>
    <Button onClick={onPick}>{act}</Button>
  </section>
)

const Show = ({ record }: { record: Saved }) => ('day' in record
  ? <Slip receipt={receiptOf(record as DayRecord, '')} />
  : <ul>{[record.name, ...record.things].filter(Boolean).map((t, i) => <li key={i}>{t}</li>)}</ul>)
