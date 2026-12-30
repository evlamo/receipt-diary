import { set } from './state.ts'

/** Keeps the app's own files in the browser, so it opens with the internet off. A new version waits until the person reloads. */
export async function offline(): Promise<void> {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return
  const reg = await navigator.serviceWorker.register('./sw.js')
  const ready = (w: ServiceWorker | null) => {
    if (!w || !navigator.serviceWorker.controller) return
    set({ update: () => {
      navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true })
      w.postMessage('take over')
    } })
  }
  ready(reg.waiting)
  reg.addEventListener('updatefound', () => { const w = reg.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed') ready(w) }) })
}
