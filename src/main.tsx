import { Component, StrictMode, useEffect, useRef, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { isDay } from './rules/day.ts'
import { allowed, CheckIn } from './screens/checkin.tsx'
import { Edit, OneDay, Today } from './screens/day.tsx'
import { Receipts, Week } from './screens/past.tsx'
import { Settings } from './screens/settings.tsx'
import { First, Welcome } from './screens/welcome.tsx'
import { Button, Link } from './ui/bits.tsx'
import { offline } from './ui/offline.ts'
import { go, usePath } from './ui/router.ts'
import { moved, refresh, start, tick, useApp } from './ui/state.ts'
import './ui/twice.ts'
import './ui/app.css'

const PAGES = [['/', 'Today'], ['/receipts', 'Receipts'], ['/week', 'Week'], ['/settings', 'Settings']] as const

/** Sends an address that no longer fits to the one that does, and looks at the clock, because the day may have changed. */
function Go({ to }: { to: string }) {
  useEffect(() => { tick(); go(to, { replace: true, force: true }) }, [to])
  return null
}

function screen(path: string, app: ReturnType<typeof useApp>): ReactNode {
  const { me, days } = app.all!
  const [, name, a, b] = path.split('/')
  if (name === 'first') return <First key="first" step={a === '2' ? 2 : 1} />
  if (name === 'settings') return <Settings />
  // An open form owns its draft even if the very last stored record goes away.
  if (!me && !Object.keys(days).length && name !== 'edit' && name !== 'check-in') return <Welcome />
  if (!name) return <Today />
  if (name === 'receipts') return <Receipts />
  if (name === 'week') return <Week start={a} />
  if (isDay(a)) {
    const d = days[a]
    if (name === 'check-in') return <Opened key={a} day={a} step={Number(b) || 1} />
    if (name === 'receipt' && d) return <OneDay record={d} />
    if (name === 'edit') return <Edited key={a} day={a} />
  }
  return <Go to="/" />
}

/** Decided once, when the screen opens. After that a check-in keeps its day while the clock moves on, or while another tab deletes it. */
function Opened({ day, step }: { day: string; step: number }) {
  const { all, blocked } = useApp()
  const started = all!.me || Object.keys(all!.days).length
  // An address can arrive before news of a restore. Recheck a cached receipt
  // before replacing the address, or even Reload will open the wrong screen.
  const cached = useRef(all!.days[day]?.printed ? all : null)
  const checking = cached.current === all && !blocked
  useEffect(() => { if (checking) void refresh() }, [checking])
  const first = useRef<string | null | undefined>(undefined)
  if (checking) return null
  if (first.current === undefined) first.current = all!.days[day]?.printed ? `/receipt/${day}` : started && allowed(day, day in all!.days, new Date()) ? null : '/'
  if (first.current === '/' && !started) return <Welcome />
  return first.current === null ? <CheckIn day={day} step={step} /> : <Go to={first.current} />
}
function Edited({ day }: { day: string }) {
  const { all } = useApp()
  const ok = useRef(Boolean(all!.days[day]?.printed))
  if (!ok.current && !all!.me && !Object.keys(all!.days).length) return <Welcome />
  return ok.current ? <Edit day={day} /> : <Go to="/" />
}

function App() {
  const path = usePath()
  const app = useApp()
  const opened = useRef(false)
  useEffect(() => {
    if (!opened.current) { opened.current = true; return }
    moved()
    // Screen readers and keyboards start at the top of the new screen.
    const main = document.getElementById('main')
    if (main && !main.contains(document.activeElement)) { main.tabIndex = -1; main.focus({ preventScroll: true }) }
  }, [path])

  const fresh = !app.all || (!app.all.me && !Object.keys(app.all.days).length)
  const bare = /^\/(first|check-in|edit)/.test(path) || (fresh && path !== '/settings')
  const page = `/${path.split('/')[1]}`
  return (
    <>
      {!bare && (
        <header className="top">
          <nav aria-label="Pages">{PAGES.map(([to, name]) => <Link key={to} to={to} data-name={name} aria-current={page === to ? 'page' : undefined}>{name}</Link>)}</nav>
        </header>
      )}
      {app.blocked && <div className="alarm" role="alert"><p><b>Couldn’t read this diary.</b> Copy any unsaved words before closing the page.</p><Button onClick={() => void refresh()}>Try again</Button></div>}
      {app.update && !bare && <div className="alarm calm" role="status"><p>A new version is ready.</p><Button onClick={app.update}>Reload</Button></div>}
      {app.all && screen(path, app)}
      <div className="toast" role="status">{app.note && <p>{app.note}</p>}</div>
    </>
  )
}

class Safe extends Component<{ children: ReactNode }, { broke: boolean }> {
  override state = { broke: false }
  static getDerivedStateFromError() { return { broke: true } }
  override render() {
    if (!this.state.broke) return this.props.children
    return <main id="main"><h1>This screen stopped working</h1><p>Reload to check what was saved.</p><div className="acts"><Button look="main" onClick={() => { location.hash = '/'; location.reload() }}>Reload</Button></div></main>
  }
}

start()
void offline().catch(() => undefined)
createRoot(document.getElementById('root')!).render(<StrictMode><Safe><App /></Safe></StrictMode>)
