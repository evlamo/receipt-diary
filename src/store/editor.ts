import { same } from '../rules/record.ts'
import { change, type Outcome, type Saved } from './db.ts'

export type Problem<T> = { kind: 'failed' } | { kind: 'conflict'; theirs: T | null }

/** `draft` belongs to the screen. `base` is what this tab last knew to be stored. */
export class Editor<T extends Saved> {
  draft: T
  problem: Problem<T> | null = null
  private base: T | null
  private kept = false
  private picked = false
  private running: Promise<boolean> | null = null
  private readonly write: (next: T, seen: T | null, expectDiary: boolean, picked: boolean) => Promise<Outcome<T>>
  private readonly blank: T
  expectDiary = false
  hold: (draft: T) => boolean = () => false
  onChange: () => void = () => {}

  constructor(blank: T, stored: T | null, write: Editor<T>['write'] = change) {
    this.blank = blank
    this.base = stored
    this.draft = stored ?? blank
    this.write = write
  }

  /** A pick counts as unsaved until it was held against what is stored, also when both versions looked the same. */
  get dirty(): boolean { return this.picked || (this.kept && !this.base) || !same(this.draft, this.base ?? this.blank) }
  get pending(): boolean { return this.dirty || !!this.running || this.problem?.kind === 'conflict' }

  set(part: Partial<T>): this {
    this.draft = { ...this.draft, ...part }
    this.onChange()
    return this
  }

  /** Saves even an empty record when explicitly requested. */
  keep(): this { this.kept = true; return this }

  save(): Promise<boolean> {
    this.running ??= this.run().finally(() => { this.running = null; this.onChange() })
    return this.running
  }

  private async run(): Promise<boolean> {
    if (this.problem?.kind === 'conflict') return false
    while (this.dirty) {
      const sent = this.draft
      if (this.hold(sent)) return false
      try {
        const r = await this.write(sent, this.base, this.expectDiary, this.picked)
        if (!r.ok) { this.problem = { kind: 'conflict', theirs: r.theirs }; return false }
        this.picked = false
        this.problem = null
        this.base = r.now
        this.draft = merge(r.now, sent, this.draft)
        // An answer typed during this write may also have changed in the other tab.
        // Don't use the unseen answer as permission to overwrite it on the next pass.
        if ((Object.keys(sent) as (keyof T)[]).some(f => f !== 'question' && f !== 'printed' &&
          !same(sent[f], r.now[f]) && !same(this.draft[f], r.now[f]))) {
          this.problem = { kind: 'conflict', theirs: r.now }
          return false
        }
      } catch {
        this.problem = { kind: 'failed' }
        return false
      }
    }
    this.problem = null
    return true
  }

  /** Losing a record is not an update to a blank record. Keep the draft and block every save. */
  sync(stored: T | null, empty = false): void {
    if (this.running || this.problem?.kind === 'conflict') return
    if (!stored && empty && !this.dirty && 'key' in this.draft && this.base) {
      // No local settings to rescue. Don't cover a pending restore preview.
      this.base = null
      this.expectDiary = false
      this.reset()
    } else if (!stored && (this.base || (empty && this.expectDiary))) {
      this.problem = { kind: 'conflict', theirs: null }
    } else if (this.dirty || same(stored, this.base)) return
    else if (stored && 'day' in stored && 'day' in this.draft && this.draft.printed && !stored.printed) {
      this.problem = { kind: 'conflict', theirs: stored }
    } else {
      this.base = stored
      this.draft = stored ?? this.blank
    }
    this.onChange()
  }

  /** What keeping this tab's version would store. A receipt printed in the other tab stays a receipt. */
  get mine(): T {
    const theirs = this.problem?.kind === 'conflict' ? this.problem.theirs : null
    return theirs && 'printed' in theirs && 'printed' in this.draft && !this.draft.printed ? { ...this.draft, printed: theirs.printed } : this.draft
  }

  /** Only the version shown can be replaced. A later change can ask again. */
  keepMine(): Promise<boolean> {
    if (this.problem?.kind === 'conflict') {
      const { theirs } = this.problem
      this.picked = true
      // The whole version on screen, also where only the other tab changed an answer.
      // `picked` stops the save if the other version is no longer the one that was shown.
      if (theirs) this.draft = this.mine
      else { this.expectDiary = false; this.keep() }
      this.base = theirs
      this.problem = null
    }
    return this.save()
  }

  takeTheirs(): void {
    if (this.problem?.kind !== 'conflict') return
    this.base = this.problem.theirs
    this.reset()
    this.onChange()
  }

  reset(): void {
    this.kept = this.picked = false
    this.draft = this.base ?? this.blank
    this.problem = null
  }
}

/** Put changes made on screen since `then` on top of the saved record. */
function merge<T extends Saved>(saved: T, then: T, screen: T): T {
  const out = { ...saved }
  for (const f of Object.keys(screen) as (keyof T)[]) if (!same(screen[f], then[f])) out[f] = screen[f]
  return out
}
