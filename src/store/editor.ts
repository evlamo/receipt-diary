import { same } from '../rules/record.ts'
import { change, type Outcome, type Saved } from './db.ts'

export type Problem<T> = { kind: 'failed' } | { kind: 'conflict'; theirs: T | null }

/**
 * One record while a person is changing it. `draft` is what is on the screen, `base` what this tab last knew to be saved.
 * Saving never goes over a change this tab has not seen: that becomes a `problem`, and the person decides.
 */
export class Editor<T extends Saved> {
  draft: T
  problem: Problem<T> | null = null
  private base: T | null
  private kept = false
  private running: Promise<boolean> | null = null
  private readonly write: (next: T, seen: T | null) => Promise<Outcome<T>>
  private readonly blank: T
  /** Called after every change that a screen should show. */
  onChange: () => void = () => {}

  constructor(blank: T, stored: T | null, write: (next: T, seen: T | null) => Promise<Outcome<T>> = change) {
    this.blank = blank
    this.base = stored
    this.draft = stored ?? blank
    this.write = write
  }

  /** Whether something on the screen is not saved. */
  get dirty(): boolean { return (this.kept && !this.base) || !same(this.draft, this.base ?? this.blank) }

  set(part: Partial<T>): this {
    this.draft = { ...this.draft, ...part }
    this.onChange()
    return this
  }

  /** Makes the next save write the record even when every answer is empty. */
  keep(): this { this.kept = true; return this }

  /** Saves until nothing is left to save. False when it could not, and then `problem` says why. */
  save(): Promise<boolean> {
    this.running ??= this.run().finally(() => { this.running = null; this.onChange() })
    return this.running
  }

  private async run(): Promise<boolean> {
    if (this.problem?.kind === 'conflict') return false
    while (this.dirty) {
      const sent = this.draft
      try {
        const r = await this.write(sent, this.base)
        if (!r.ok) { this.problem = { kind: 'conflict', theirs: r.theirs }; return false }
        this.problem = null
        this.base = r.now
        this.draft = merge(r.now, sent, this.draft)
      } catch {
        this.problem = { kind: 'failed' }
        return false
      }
    }
    this.problem = null
    return true
  }

  /** Takes in what another tab saved, unless something here is still waiting. Then the next save sorts it out. */
  sync(stored: T | null): void {
    if (this.dirty || this.running || same(stored, this.base)) return
    this.base = stored
    this.draft = stored ?? this.blank
    this.onChange()
  }

  /** Saves this version over the one the person was shown, and only over that one. */
  keepMine(): Promise<boolean> {
    if (this.problem?.kind === 'conflict') {
      const { theirs } = this.problem
      // Deleted elsewhere: the whole record is brought back, not only the last change.
      if (theirs) this.draft = merge(theirs, this.base ?? this.blank, this.draft)
      this.base = theirs
      this.problem = null
    }
    return this.save()
  }

  takeTheirs(): void {
    if (this.problem?.kind !== 'conflict') return
    this.base = this.problem.theirs
    this.draft = this.base ?? this.blank
    this.problem = null
    this.onChange()
  }

  /** Drops what is not saved. */
  reset(): void {
    this.draft = this.base ?? this.blank
    this.problem = null
  }
}

/** The saved record, with the fields on top that changed on the screen since `then`. */
function merge<T extends Saved>(saved: T, then: T, screen: T): T {
  const out = { ...saved }
  for (const f of Object.keys(screen) as (keyof T)[]) if (!same(screen[f], then[f])) out[f] = screen[f]
  return out
}
