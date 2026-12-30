/** Two presses at one spot in less time than this are one double click, or one shaky finger. */
const QUICK = 350
const NEAR = 12

let last: { at: number; x: number; y: number; on: Element } | null = null

/**
 * The second half of a double click does nothing. Without this it would take back the number just picked, or answer the next
 * question before it was read. Links are left alone, because people go through the weeks with quick presses. So are the
 * keyboard and the boxes to write in, where a double click picks a word.
 */
addEventListener('click', (e) => {
  const on = e.target as Element
  // A press on a label is passed on by the browser to its button, as a second click at the same moment.
  if (on !== last?.on && on instanceof HTMLInputElement && last?.on.closest('label')?.control === on) return
  if (e.detail === 0 || !on.closest('button, a, .pick label')) return
  const now = e.timeStamp
  if (last && !on.closest('a') && now - last.at < QUICK && Math.hypot(e.clientX - last.x, e.clientY - last.y) < NEAR) {
    e.preventDefault()
    e.stopImmediatePropagation()
    return
  }
  last = { at: now, x: e.clientX, y: e.clientY, on }
}, true)
