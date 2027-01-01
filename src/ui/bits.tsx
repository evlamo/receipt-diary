import { Fragment, useEffect, useId, useRef, type AnchorHTMLAttributes, type ButtonHTMLAttributes, type MouseEvent, type ReactNode } from 'react'
import { go } from './router.ts'

export function Link({ to, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }) {
  const click = (e: MouseEvent) => {
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    go(to)
  }
  return <a href={`#${to}`} onClick={click} {...rest} />
}

type Look = 'main' | 'plain' | 'quiet' | 'danger'
export function Button({ look = 'plain', className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { look?: Look }) {
  return <button type="button" className={`btn ${look} ${className}`} {...rest} />
}

/** Give the file name a line of its own. */
export function FileNote({ message }: { message: string }) {
  return <p role="status">{message.split('\n').map((line, i) => <Fragment key={i}>{i > 0 && <br />}{line}</Fragment>)}</p>
}

/** A question over the page. Escape, and the first button, both mean "leave it as it is".
 *  `sudden` is for one that can appear while somebody types: no button has the keys yet. */
export function Dialog({ title, children, onClose, sudden }: { title: string; children: ReactNode; onClose: () => void; sudden?: boolean }) {
  const titleId = useId()
  const box = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = box.current!
    d.showModal()
    if (sudden) d.focus()
    return () => d.close()
  }, [sudden])
  return (
    // Chrome closes it at the second Escape in a row without asking, so then it is opened again.
    <dialog ref={box} tabIndex={-1} aria-labelledby={titleId} onCancel={(e) => { e.preventDefault(); onClose() }} onClose={() => { if (box.current?.isConnected && !box.current.open) box.current.showModal() }}>
      <h2 id={titleId}>{title}</h2>
      {children}
    </dialog>
  )
}

/** One choice out of a few. Pressing the chosen one again clears it. */
export function Pick<T extends string | number>({ label, hint, options, value, onPick, look }: { label: ReactNode; hint?: string; options: readonly (readonly [T, string])[]; value: T | null; onPick: (v: T | null) => void; look: 'row' | 'chips' }) {
  const name = useRef(`p${Math.random().toString(36).slice(2)}`).current
  return (
    <fieldset className={`pick ${look}`}>
      <legend dir="auto">{label}{hint && <span className="hide"> {hint}</span>}</legend>
      <div>
        {options.map(([v, text]) => (
          <label key={v}>
            <input
              type="radio" name={name} checked={value === v} onChange={() => onPick(v)} onClick={() => { if (value === v) onPick(null) }}
              // Browsers do nothing when the space bar is pressed on the chosen one.
              onKeyDown={(e) => { if (e.key === ' ' && value === v) { e.preventDefault(); onPick(null) } }}
            />
            <span>{text}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

interface Box { label: string; hidden?: boolean; value: string; onText: (v: string) => void; max: number; focus?: boolean; then?: string }

/** A labelled box. It never cuts a text: past `max` it says by how much, and the screen does not go on. */
function Field({ label, hidden, value, max, then = 'All of it is in the box. Make it shorter to go on.', children }: Box & { children: (tie: { 'aria-invalid'?: true; 'aria-describedby'?: string }) => ReactNode }) {
  const id = useId()
  const over = value.length - max
  return (
    <div className="field">
      <label>
        <span className={hidden ? 'hide' : ''}>{label}</span>
        {children(over > 0 ? { 'aria-invalid': true, 'aria-describedby': id } : {})}
      </label>
      {over > 0 && <p id={id} className="bad" role="status"><b>{over.toLocaleString('en-US')} {over === 1 ? 'character' : 'characters'} too many.</b> {then}</p>}
    </div>
  )
}

/** Goes to the first box with a text that is too long. False when there is none. */
export function stopAtLong(): boolean {
  const box = document.querySelector<HTMLElement>('main [aria-invalid]')
  box?.focus()
  return Boolean(box)
}

/** A text box that grows with its text. */
export const Text = (p: Box) => <Field {...p}>{(tie) => <textarea dir="auto" rows={4} value={p.value} autoFocus={p.focus} onChange={(e) => p.onText(e.target.value)} {...tie} />}</Field>

export const Line = (p: Box) => <Field {...p}>{(tie) => <input type="text" dir="auto" autoComplete="off" value={p.value} autoFocus={p.focus} onChange={(e) => p.onText(e.target.value)} {...tie} />}</Field>

/** On a phone, putting the cursor in a box opens the keyboard over the question, so only a computer does it. */
export const typing = (): boolean => matchMedia('(pointer: fine)').matches
