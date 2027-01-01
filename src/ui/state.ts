import { useSyncExternalStore } from 'react'
import { readAll, type All } from '../store/db.ts'

/** What every screen reads. `now` is the moment the page last looked at the clock. */
export interface State { all: All | null; now: Date; blocked: boolean; note: string; update: (() => void) | null }

let state: State = { all: null, now: new Date(), blocked: false, note: '', update: null }
const heard = new Set<() => void>()

export function set(part: Partial<State>): void {
  state = { ...state, ...part }
  for (const f of heard) f()
}
export const get = (): State => state
export const useApp = (): State => useSyncExternalStore((f) => { heard.add(f); return () => { heard.delete(f) } }, get)

/** Looks at the clock again, for a screen that can't wait for the next minute. */
export const tick = (): void => set({ now: new Date() })

let asked = 0
/** Reads everything again. Only the newest reading counts when two overlap. */
export async function refresh(): Promise<void> {
  const mine = ++asked
  try {
    const all = await readAll()
    if (mine !== asked) return
    const before = state.all
    set({ all, now: new Date(), blocked: false })
    if (before && (before.me || Object.keys(before.days).length) && !all.me && !Object.keys(all.days).length) {
      say('This diary is now empty in this browser.')
    }
  } catch {
    if (mine === asked) set({ all: state.all ?? { me: null, days: {} }, now: new Date(), blocked: true })
  }
}

const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('receipts')
channel?.addEventListener('message', () => void refresh())

/** Call after every write: this tab reads it back, and the others are told. */
export async function saved(): Promise<void> {
  try { channel?.postMessage('changed') } catch { /* The write already committed. */ }
  await refresh()
}

export function start(): void {
  void refresh()
  // A page kept open overnight, or brought back by the back button, may show an old day and old records.
  addEventListener('pageshow', (e) => { if (e.persisted) void refresh() })
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void refresh() })
  setInterval(() => { if (!document.hidden) set({ now: new Date() }) }, 60_000)
}

let clear = 0
let saidAt = 0
export function say(note: string): void {
  clearTimeout(clear)
  saidAt = performance.now()
  set({ note })
  clear = window.setTimeout(() => set({ note: '' }), 6000)
}

/** A note belongs to the screen it was said on, or to the one that opens right after it. */
export function moved(): void {
  if (state.note && performance.now() - saidAt > 1000) set({ note: '' })
}
