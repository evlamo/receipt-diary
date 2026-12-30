import { useEffect, useRef, type AnchorHTMLAttributes, type ButtonHTMLAttributes, type MouseEvent, type ReactNode } from 'react'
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

/** A question over the page. Escape, and the first button, both mean "leave it as it is". */
export function Dialog({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = box.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog ref={box} aria-labelledby="dialog-title" onCancel={(e) => { e.preventDefault(); onClose() }}>
      <h2 id="dialog-title">{title}</h2>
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

/** A text box that grows with its text. */
export function Text({ label, hidden, value, onText, max, focus = false }: { label: string; hidden?: boolean; value: string; onText: (v: string) => void; max: number; focus?: boolean }) {
  return (
    <label className="field">
      <span className={hidden ? 'hide' : ''}>{label}</span>
      <textarea dir="auto" rows={4} maxLength={max} value={value} autoFocus={focus} onChange={(e) => onText(e.target.value)} />
    </label>
  )
}

export function Line({ label, hidden, value, onText, max, focus = false }: { label: string; hidden?: boolean; value: string; onText: (v: string) => void; max: number; focus?: boolean }) {
  return (
    <label className="field">
      <span className={hidden ? 'hide' : ''}>{label}</span>
      <input type="text" dir="auto" autoComplete="off" maxLength={max} value={value} autoFocus={focus} onChange={(e) => onText(e.target.value)} />
    </label>
  )
}

/** On a phone, putting the cursor in a box opens the keyboard over the question, so only a computer does it. */
export const typing = (): boolean => matchMedia('(pointer: fine)').matches
