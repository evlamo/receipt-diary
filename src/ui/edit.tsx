import { useEffect, useReducer, useRef, useState, type ReactNode } from 'react'
import { receiptOf } from '../rules/receipt.ts'
import type { DayRecord } from '../rules/record.ts'
import type { Saved } from '../store/db.ts'
import { Editor } from '../store/editor.ts'
import { Slip } from '../slip/slip.tsx'
import { Button, Dialog } from './bits.tsx'
import { go, setGuard } from './router.ts'
import { saved } from './state.ts'

const WAIT = 400

/** Holds one record while a screen changes it. With `auto`, every change is saved shortly after it is made. */
export function useEditor<T extends Saved>(blank: T, stored: T | null, auto: boolean) {
  const [, draw] = useReducer((n: number) => n + 1, 0)
  const [leaving, setLeaving] = useState<string | null>(null)
  const [editor] = useState(() => new Editor<T>(blank, stored))
  const timer = useRef(0)

  const save = async (): Promise<boolean> => {
    clearTimeout(timer.current)
    const changed = editor.dirty
    const ok = await editor.save()
    if (changed && ok) await saved()
    return ok
  }
  const latest = useRef(save)
  latest.current = save

  useEffect(() => {
    editor.onChange = draw
    const flush = () => { if (auto && editor.dirty) void latest.current() }
    const hidden = () => { if (document.hidden) flush() }
    const unload = (e: BeforeUnloadEvent) => { if (editor.dirty) { flush(); e.preventDefault() } }
    document.addEventListener('visibilitychange', hidden)
    addEventListener('beforeunload', unload)
    // Leaving a box saves it at once, so a backup made right after typing has the last word in it.
    document.addEventListener('focusout', flush)
    setGuard((to) => {
      if (!editor.dirty) return true
      if (auto) void latest.current().then((ok) => { if (ok) go(to, { force: true }); else setLeaving(to) })
      else setLeaving(to)
      return false
    })
    return () => {
      clearTimeout(timer.current)
      document.removeEventListener('visibilitychange', hidden)
      removeEventListener('beforeunload', unload)
      document.removeEventListener('focusout', flush)
      setGuard(null)
      editor.onChange = () => {}
    }
  }, [editor, auto])
  useEffect(() => { editor.sync(stored) }, [editor, stored])

  const set = (part: Partial<T>) => {
    editor.set(part)
    clearTimeout(timer.current)
    if (auto) timer.current = window.setTimeout(() => void latest.current(), WAIT)
  }
  const dialogs = (
    <>
      <Trouble editor={editor} again={() => void save()} mine={() => void editor.keepMine().then((ok) => (ok ? saved() : undefined))} />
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
function Trouble<T extends Saved>({ editor, again, mine }: { editor: Editor<T>; again: () => void; mine: () => void }) {
  const p = editor.problem
  if (!p) return null
  if (p.kind === 'failed') {
    return <div className="alarm" role="alert"><p><b>Not saved.</b> This browser is out of space, or won’t let the page save. Your words are still here. Copy them before you close the page.</p><Button onClick={again}>Try again</Button></div>
  }
  const stay = () => {}
  if (!p.theirs) {
    return (
      <Dialog title="This was deleted in another tab" onClose={stay}>
        <p>Do you want to save it again?</p>
        <div className="acts"><Button look="main" onClick={mine}>Save it again</Button><Button onClick={() => { editor.takeTheirs() }}>Leave it deleted</Button></div>
      </Dialog>
    )
  }
  return (
    <Dialog title="This was changed in another tab" onClose={stay}>
      <p>Nothing has been replaced yet. Which one do you want to keep?</p>
      <div className="versions">
        <Version title="This tab" act="Keep this tab’s" onPick={mine}><Show record={editor.draft} /></Version>
        <Version title="The other tab" act="Keep the other tab’s" onPick={() => editor.takeTheirs()}><Show record={p.theirs} /></Version>
      </div>
    </Dialog>
  )
}

const Version = ({ title, act, onPick, children }: { title: string; act: string; onPick: () => void; children: ReactNode }) => <section><h3>{title}</h3>{children}<Button onClick={onPick}>{act}</Button></section>

const Show = ({ record }: { record: Saved }) => ('day' in record
  ? <Slip receipt={receiptOf(record as DayRecord, '')} />
  : <ul>{[record.name, ...record.things].filter(Boolean).map((t, i) => <li key={i}>{t}</li>)}</ul>)
