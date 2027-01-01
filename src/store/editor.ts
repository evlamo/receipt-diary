import { needsShortening } from '../rules/questions.ts'
import { same } from '../rules/record.ts'
import { change, looksSame, samePrinting, type Outcome, type Saved } from './db.ts'

export type Problem<T> = { kind: 'failed' } | { kind: 'conflict'; theirs: T | null }

/** `draft` belongs to the screen. `base` is what this tab last knew to be stored. */
export class Editor<T extends Saved> {
  draft: T
  problem: Problem<T> | null = null
  private base: T | null
  private readonly checkIn: boolean
  private displayed: T | null
  printedHere = false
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
    this.displayed = this.base = stored
    this.draft = stored ?? blank
    this.checkIn = 'day' in blank && !(stored && 'day' in stored && stored.printed)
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

  /** An unchanged long answer on a saved receipt need not be rewritten. */
  unchanged(field: 'well' | 'missed' | 'tomorrow'): boolean {
    return !!this.base && 'day' in this.base && !!this.base.printed && 'day' in this.draft && this.draft.printed === this.base.printed && this.base[field] === this.draft[field]
  }

  get shorten() {
    return 'day' in this.draft ? needsShortening(this.draft, this.base && 'day' in this.base ? this.base : null) : undefined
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
      // A check-in is not Edit. A reply or sync can close it, but cannot
      // give it permission to put another word into a printed receipt.
      if (!this.picked && this.base && 'day' in this.base && this.base.printed && !samePrinting(this.displayed, this.base)) {
        this.problem = { kind: 'conflict', theirs: this.base }
        return false
      }
      try {
        const r = await this.write(sent, this.base, this.expectDiary, this.picked)
        if (!r.ok) {
          this.problem = r.long ? null : { kind: 'conflict', theirs: r.theirs }
          return false
        }
        this.printedHere = this.checkIn && 'day' in sent && !!sent.printed && 'day' in r.now && !!r.now.printed
        this.picked = false
        this.problem = null
        this.base = r.now
        // Changes since submission belong to the person. Rebase only if
        // they don't touch another answer or cross into a receipt.
        const typing = (Object.keys(this.draft) as (keyof T)[]).filter(k => !same(this.draft[k], sent[k]))
        const receipt = 'day' in r.now && !!r.now.printed && !samePrinting(this.displayed, r.now)
        if (typing.some(k => k !== 'question' && k !== 'printed' && !same(this.draft[k], r.now[k]) &&
          (receipt || !same(sent[k], r.now[k])))) {
          this.problem = { kind: 'conflict', theirs: r.now }
          return false
        }
        const next = { ...r.now }
        for (const k of typing) if (!receipt || (k !== 'question' && k !== 'printed')) next[k] = this.draft[k]
        this.draft = next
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
      if (!this.checkIn) this.displayed = stored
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
      if (!this.checkIn) this.displayed = theirs
      this.base = theirs
      this.problem = null
    }
    return this.save()
  }

  async takeTheirs(current?: T | null): Promise<boolean> {
    if (this.problem?.kind !== 'conflict') return false
    const shown = this.problem.theirs
    const latest = current === undefined ? shown : current
    if (!looksSame(latest, shown)) {
      // The other tab may have changed its words to ours. Both versions
      // were shown, but the person picked its earlier words, not ours.
      if (shown && latest && looksSame(latest, this.mine) && ('key' in shown || samePrinting(shown, latest))) {
        this.draft = shown
        this.problem = { kind: 'conflict', theirs: latest }
        return this.keepMine()
      }
      this.problem = { kind: 'conflict', theirs: latest }
      this.onChange()
      return false
    }
    if (!this.checkIn) this.displayed = latest
    this.base = latest
    this.reset()
    this.onChange()
    return true
  }

  reset(): void {
    this.kept = this.picked = false
    this.draft = this.base ?? this.blank
    this.problem = null
  }
}
