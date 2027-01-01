import { blankDay, blankMe, LIMITS, longMe } from '../rules/record.ts'
import { receiptOf } from '../rules/receipt.ts'
import { Slip } from '../slip/slip.tsx'
import { Button, Line, stopAtLong, typing } from '../ui/bits.tsx'
import { useEditor } from '../ui/edit.tsx'
import { back, finish, go } from '../ui/router.ts'
import { useApp } from '../ui/state.ts'
import { Restore } from './settings.tsx'

const EXAMPLE = receiptOf({
  ...blankDay('2026-12-29'), mood: 4, energy: 2, focus: 3, stress: 2,
  well: 'Long walk before work\nSoup came out right', missed: 'Dentist call', why: 'forgot', tomorrow: 'Call at nine', printed: '2026-12-29T21:41',
}, '')

export function Welcome() {
  return (
    <main id="main" className="welcome">
      <div>
        <h1>A receipt for your day</h1>
        <p>A short evening diary, printed like a store receipt. Good day or bad, the total is always one day.</p>
        <div className="acts"><Button look="main" onClick={() => go('/first/1')}>Start</Button></div>
        <ul className="plain">
          <li>Your diary stays in this browser unless you export it. Anyone who uses this browser can read it.</li>
          <li>Clearing this browser’s data deletes your receipts, so save a backup now and then.</li>
          <li>This is a diary, not medical or mental health help.</li>
        </ul>
        <div className="again"><Restore look="quiet" /></div>
      </div>
      <figure><figcaption>An example</figcaption><Slip receipt={EXAMPLE} /></figure>
    </main>
  )
}

const SHORTER = 'Make it shorter to go on.'

/** The two first questions. Leaving them empty is an answer too, so this is seen once. */
export function First({ step }: { step: 1 | 2 }) {
  const { all } = useApp()
  const { editor, draft, set, save, dialogs } = useEditor(blankMe(), all!.me, { auto: true, hold: longMe })
  const filled = step === 1 ? draft.name.trim() !== '' : draft.things.some((t) => t.trim())
  const next = async () => {
    if (stopAtLong()) return
    if (step === 2) editor.keep()
    if (!(await save())) return
    if (step === 1) go('/first/2')
    else finish('/')
  }
  return (
    <main id="main">
      <form className="ask" onSubmit={(e) => { e.preventDefault(); void next() }}>
        <p className="where"><span>{step} of 2</span></p>
        {step === 1 ? (
          <>
            <h1>What name goes on the receipt?</h1>
            <Line key="name" label="Name" hidden value={draft.name} max={LIMITS.name} then={SHORTER} focus={typing()} onText={(name) => set({ name })} />
          </>
        ) : (
          <>
            <h1>What should it ask you about each night?</h1>
            <p className="hint">{'Up to three things, such as “Guitar” or “A\u00a0walk”.'}</p>
            {draft.things.map((t, i) => <Line key={i} label={`Thing ${i + 1}`} hidden value={t} max={LIMITS.thing} then={SHORTER} focus={i === 0 && typing()} onText={(v) => set({ things: draft.things.with(i, v) })} />)}
          </>
        )}
        <div className="acts"><Button look="main" type="submit">{filled ? 'Next' : 'Skip'}</Button>{step === 2 && <Button look="quiet" onClick={() => back('/first/1')}>Back</Button>}</div>
      </form>
      {dialogs}
    </main>
  )
}
