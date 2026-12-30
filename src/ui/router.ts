import { useSyncExternalStore } from 'react'

/** Screens live after the # in the address, so a plain file host in any folder can serve every one of them. */
const heard = new Set<() => void>()
const tell = () => { for (const f of heard) f() }
const here = (): string => location.hash.slice(1) || '/'

/** Set by a screen with unsaved changes. It returns true when leaving is fine, or asks the person and returns false. */
let guard: ((to: string) => boolean) | null = null
export const setGuard = (g: typeof guard): void => { guard = g }

let shown = here()
addEventListener('popstate', () => {
  const to = here()
  if (to !== shown && guard && !guard(to)) {
    // The browser has already moved, so the address is put back while the person decides.
    history.pushState(null, '', `#${shown}`)
    return
  }
  shown = to
  tell()
})

export const usePath = (): string => useSyncExternalStore((f) => { heard.add(f); return () => { heard.delete(f) } }, () => shown)

export function go(to: string, how: { replace?: boolean; force?: boolean } = {}): void {
  if (!how.force && to !== shown && guard && !guard(to)) return
  if (to !== here()) history[how.replace ? 'replaceState' : 'pushState'](null, '', `#${to}`)
  shown = to
  tell()
  scrollTo(0, 0)
}
