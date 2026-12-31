import { useEffect, useState, type ReactNode } from 'react'
import { AreaView } from './components/AreaView'
import { Dashboard } from './components/Dashboard'
import { FlipPanel, markStarted } from './components/FlipPanel'
import { GoalView } from './components/GoalView'
import { MindMap } from './components/MindMap'
import { Settings } from './components/Settings'
import { AreaIcon, Icon } from './components/ui'
import { AREAS, areaOf } from './lib/areas'
import { closePanel, goTo, useRoute, type Page } from './lib/nav'
import { YEAR } from './lib/progress'
import { useStore } from './store'
import type { AreaId, DataFile } from './types'

const NAV: Array<{ page: Page; label: string }> = [
  { page: 'board', label: 'Visionboard' },
  { page: 'dashboard', label: 'Dashboard' },
  { page: 'einstellungen', label: 'Einstellungen' },
]

interface Panel {
  title: string
  ton?: string
  front: ReactNode
  body: ReactNode
}

function panelFor(key: string, data: DataFile): Panel | null {
  if (key === 'stand') {
    return { title: `Unser Jahr ${YEAR}`, front: <><span className="center-year">{YEAR}</span>Dashboard</>, body: <Dashboard /> }
  }
  const [type, ...rest] = key.split('.')
  const id = rest.join('.')
  if (type === 'bereich' && AREAS.some((a) => a.id === id)) {
    const a = areaOf(id as AreaId)
    return { title: a.name, ton: a.ton, front: <><AreaIcon id={a.id} size={34} />{a.name}</>, body: <AreaView id={a.id} /> }
  }
  // Auch gelöschte Ziele, damit die Fläche beim Löschen noch zudrehen kann
  const g = type === 'ziel' ? data.goals.find((x) => x.id === id) : undefined
  return g ? { title: g.title, ton: areaOf(g.area).ton, front: g.title, body: <GoalView goal={g} /> } : null
}

export function App() {
  const route = useRoute()
  const { page } = route
  const data = useStore((s) => s.data)
  // Unbekannte Flächen (z. B. ein Ziel, das es nicht mehr gibt) werden übergangen
  const panels = route.panels.filter((k) => panelFor(k, data))
  const mode = useStore((s) => s.mode)
  const sync = useStore((s) => s.sync)

  // Geschlossene Flächen bleiben gezeichnet, bis sie zurückgedreht sind
  const [shown, setShown] = useState<string[]>(panels)
  const stack = [...shown.filter((k) => !panels.includes(k)).reduce((l, k) => {
    l.splice(shown.indexOf(k), 0, k)
    return l
  }, [...panels])]
  const signature = stack.join('/')
  useEffect(() => setShown(signature ? signature.split('/') : []), [signature])

  useEffect(() => {
    useStore.getState().init()
    markStarted()
  }, [])

  const anyOpen = panels.length > 0
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && anyOpen && !document.querySelector('dialog[open]')) closePanel()
    }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [anyOpen])

  const syncText = { idle: 'Gespeichert', busy: 'Speichert …', offline: 'Offline', error: 'Nicht gespeichert' }[sync.status]

  return (
    <>
      <div key={page} className={`ebene ebene-${page}`} inert={anyOpen}>
        <div className="szene-zoom" data-covered={anyOpen || undefined}>
          <header className="kopf">
            <h1>{page === 'board' ? <>Visionboard <span>{YEAR}</span></> : NAV.find((n) => n.page === page)!.label}</h1>
            {mode === 'demo'
              ? <button type="button" className="badge" onClick={() => goTo('einstellungen')}>Testversion<span className="nur-breit"> · Beispieldaten</span></button>
              : <button type="button" className="badge" onClick={() => useStore.getState().syncNow()}>{syncText}</button>}
          </header>
          <main>
            {page === 'board' && <MindMap />}
            {page === 'dashboard' && <Dashboard />}
            {page === 'einstellungen' && <Settings />}
          </main>
        </div>
      </div>

      {stack.map((key, i) => {
        const p = panelFor(key, data)
        if (!p) return null
        return (
          <FlipPanel
            key={key}
            id={key}
            ton={p.ton}
            title={p.title}
            front={p.front}
            closing={!panels.includes(key)}
            covered={stack.slice(i + 1).some((k) => panels.includes(k))}
            onClosed={() => setShown((s) => s.filter((k) => k !== key))}
          >
            {p.body}
          </FlipPanel>
        )
      })}

      <nav className="leiste" aria-label="Hauptnavigation" inert={anyOpen} data-weg={anyOpen || undefined}>
        {NAV.map((n) => (
          <button key={n.page} type="button" aria-current={n.page === page ? 'page' : undefined} onClick={() => n.page !== page && goTo(n.page)}>
            <Icon name={n.page} size={22} />
            {n.label}
          </button>
        ))}
      </nav>
    </>
  )
}
