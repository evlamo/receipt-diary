import { useSyncExternalStore } from 'react'
import { choices } from '../rules/day.ts'

/** Screens live after the # in the address, so a plain file host in any folder can serve every one of them. */
const heard = new Set<() => void>()
const tell = () => { for (const f of heard) f() }
const here = (): string => location.hash.slice(1) || '/'
const flow = (path: string) => path.split('/')[1]

/** Each history entry knows its place, the place from which its flow (such as a check-in) was opened, and which day it was then. A reload keeps it. */
interface Spot { n: number; base: number; on?: string }
const today = () => choices(new Date()).day
const spot = (): Spot => (history.state as Spot | null) ?? { n: 0, base: 0 }

/** Set by a screen with unsaved changes. It returns true when leaving is fine, or deals with it and returns false. */
let guard: ((to: string) => boolean) | null = null
export const setGuard = (g: typeof guard): void => { guard = g }

let shown = here()
let after: (() => void) | null = null
addEventListener('popstate', () => {
  const to = here()
  if (to !== shown && guard && !guard(to)) {
    // The browser has already moved, so the address is put back while the person decides.
    history.pushState({ ...spot(), n: spot().n + 1 }, '', `#${shown}`)
    return
  }
  shown = to
  if (after) { const f = after; after = null; f() } else tell()
})

export const usePath = (): string => useSyncExternalStore((f) => { heard.add(f); return () => { heard.delete(f) } }, () => shown)

export function go(to: string, how: { replace?: boolean; force?: boolean } = {}): void {
  if (!how.force && to !== shown && guard && !guard(to)) return
  if (to !== here()) {
    const { n, base, on } = spot()
    const same = flow(to) === flow(shown)
    const day = same ? on : today()
    if (how.replace) history.replaceState({ n, base, on: day }, '', `#${to}`)
    else history.pushState({ n: n + 1, base: same ? base : n, on: day }, '', `#${to}`)
  }
  shown = to
  tell()
  scrollTo(0, 0)
}

/** Which day it was when this flow was opened, or when its day was last picked. */
export const openedOn = (): string | undefined => spot().on
export const pickedToday = (): void => history.replaceState({ ...spot(), on: today() }, '')

/** Leaves a flow of several screens for good: the back button then skips all of them. */
export function finish(to: string): void {
  guard = null
  const { n, base } = spot()
  const from = flow(shown)
  if (n <= base) { go(to, { replace: true }); return }
  after = () => { go(to, { replace: flow(shown) === from || to === shown }) }
  history.go(base - n)
}

/** One screen back inside a flow. `to` is used when the flow was opened here, and there is nothing of it to go back to. */
export function back(to: string): void {
  const { n, base } = spot()
  if (n > base + 1) history.back()
  else go(to, { replace: true })
}
