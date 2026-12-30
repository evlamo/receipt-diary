import { useRef, useState } from 'react'
import { calendarDay, longDay, stamp } from '../rules/day.ts'
import { blankMe, LIMITS, longMe } from '../rules/record.ts'
import { BadBackup, backupText, MAX_BYTES, planOf, readBackup, type Backup, type Plan } from '../store/backup.ts'
import { readAll, restore, wipe } from '../store/db.ts'
import { Button, Dialog, Line } from '../ui/bits.tsx'
import { useEditor } from '../ui/edit.tsx'
import { hand } from '../ui/files.ts'
import { go } from '../ui/router.ts'
import { saved, say, useApp } from '../ui/state.ts'

const count = (n: number) => (n === 1 ? '1 day' : `${n} days`)

async function saveBackup(): Promise<void> {
  try {
    const now = new Date()
    const file = new Blob([backupText(await readAll(), stamp(now))], { type: 'application/json' })
    if (await hand(file, `receipts-backup-${calendarDay(now)}.json`, false)) say('Backup saved')
  } catch { say('This browser could not read your receipts, so there is no backup.') }
}

export function Settings() {
  const { all } = useApp()
  const days = Object.keys(all!.days).length
  const some = days > 0 || all!.me !== null
  const [deleting, setDeleting] = useState(false)
  const destroy = async () => {
    setDeleting(false)
    try { await wipe(); await saved(); say('Everything is deleted'); go('/', { replace: true }) } catch { say('This browser could not delete it. Nothing was changed.') }
  }
  return (
    <main id="main" className="settings">
      <h1>Settings</h1>
      {some && <First />}
      <section>
        <h2>Backup</h2>
        <p>Your receipts are only in this browser. Clearing this browser’s data deletes them. A backup is one file with everything in it, and anyone who opens the file can read it.</p>
        <div className="acts"><Button look="main" disabled={!some} onClick={() => void saveBackup()}>Save a backup</Button><Restore /></div>
      </section>
      {some && (
        <section>
          <h2>Delete everything</h2>
          <p>Your days and these settings, in this browser.</p>
          <div className="acts"><Button onClick={() => setDeleting(true)}>Delete everything</Button></div>
        </section>
      )}
      <section>
        <h2>Privacy</h2>
        <p>Nothing you write leaves this browser. Anyone who uses this browser can read it.</p>
        <p><a href="./licenses.txt">Licenses</a></p>
      </section>
      {deleting && (
        <Dialog title="Delete everything?" onClose={() => setDeleting(false)}>
          <p>{days ? `${count(days)} and your settings` : 'Your settings'} will be gone from this browser. This can’t be undone.</p>
          <div className="acts"><Button look="main" onClick={() => setDeleting(false)}>Keep it</Button><Button onClick={() => void saveBackup()}>Save a backup first</Button><Button look="danger" onClick={() => void destroy()}>Delete everything</Button></div>
        </Dialog>
      )}
    </main>
  )
}

const SHORTER = 'Not saved yet. Make it shorter to save it.'

function First() {
  const { all } = useApp()
  const { draft, set, dialogs } = useEditor(blankMe(), all!.me, { auto: true, hold: longMe })
  return (
    <section>
      <Line label="Name on the receipt" value={draft.name} max={LIMITS.name} then={SHORTER} onText={(name) => set({ name })} />
      <fieldset className="three">
        <legend>Ask me each night about</legend>
        {draft.things.map((t, i) => <Line key={i} label={`Thing ${i + 1}`} hidden value={t} max={LIMITS.thing} then={SHORTER} onText={(v) => set({ things: draft.things.with(i, v) })} />)}
      </fieldset>
      {dialogs}
    </section>
  )
}

/** The button, and what it finds in the file. `quiet` is for the first screen, where it stands alone. */
export function Restore({ look }: { look?: 'quiet' }) {
  const input = useRef<HTMLInputElement>(null)
  const [found, setFound] = useState<{ file: Backup; plan: Plan; again: boolean } | null>(null)
  const [bad, setBad] = useState('')

  const choose = async (f: File | undefined) => {
    if (input.current) input.current.value = ''
    if (!f) return
    setBad('')
    try {
      if (f.size > MAX_BYTES) throw new BadBackup('This file is too big to be a Receipts backup. Nothing was changed.')
      const file = readBackup(await f.text())
      setFound({ file, plan: planOf(file, await readAll()), again: false })
    } catch (e) { setBad(e instanceof BadBackup ? e.message : 'This file could not be read. Nothing was changed.') }
  }
  const run = async (replace: boolean) => {
    if (!found) return
    try {
      const r = await restore(found.file, replace, found.plan)
      if (!r.ok) { setFound({ ...found, plan: r.plan, again: true }); return }
      const n = r.plan.add.length + (replace ? r.plan.differ.length : 0)
      setFound(null)
      await saved()
      say(n ? `Restored ${count(n)}` : 'Restored')
    } catch { setFound(null); setBad('This browser could not save the backup. Nothing was changed.') }
  }

  const p = found?.plan
  const differ = p ? p.differ.length + (p.me === 'differ' ? 1 : 0) : 0
  const add = p ? p.add.length + (p.me === 'add' ? 1 : 0) : 0
  const today = calendarDay(new Date())
  return (
    <>
      <Button look={look} onClick={() => input.current?.click()}>Restore a backup</Button>
      <input ref={input} type="file" accept=".json,application/json" hidden aria-label="Backup file" onChange={(e) => void choose(e.target.files?.[0])} />
      {bad && <p className="bad" role="alert">{bad}</p>}
      {p && (
        <Dialog title={add || differ ? 'Restore this backup?' : 'Nothing to restore'} onClose={() => setFound(null)}>
          {found.again && <p role="alert"><b>Something changed here in the meantime, so nothing was replaced. Please look again.</b></p>}
          <ul className="plain">
            {p.add.length > 0 && <li>{count(p.add.length)} will be added.</li>}
            {p.same > 0 && <li>{count(p.same)} {p.same === 1 ? 'is' : 'are'} already here.</li>}
            {p.me === 'add' && <li>The name and the things to ask about will be added.</li>}
            {p.differ.length > 0 && <li>{count(p.differ.length)} {p.differ.length === 1 ? 'is' : 'are'} different here: {p.differ.slice(0, 5).map((d) => longDay(d.day, today)).join('; ')}{p.differ.length > 5 && `; and ${p.differ.length - 5} more`}.</li>}
            {p.me === 'differ' && <li>The name or the things to ask about are different here.</li>}
            {!add && !differ && !p.same && <li>There is nothing in it.</li>}
          </ul>
          <div className="acts">
            {differ > 0 ? (
              <><Button look="main" onClick={() => void run(false)}>Keep what is here</Button><Button look="danger" onClick={() => void run(true)}>Replace with the backup</Button><Button look="quiet" onClick={() => setFound(null)}>Cancel</Button></>
            ) : add > 0 ? (
              <><Button look="main" onClick={() => void run(false)}>Restore</Button><Button look="quiet" onClick={() => setFound(null)}>Cancel</Button></>
            ) : <Button look="main" onClick={() => setFound(null)}>Close</Button>}
          </div>
        </Dialog>
      )}
    </>
  )
}
