import { Fragment, useEffect, useState, type ReactNode } from 'react'
import { AreaView } from './components/AreaView'
import { Dashboard } from './components/Dashboard'
import { FlipPanel, markStarted } from './components/FlipPanel'
import { GoalView } from './components/GoalView'
import { MindMap } from './components/MindMap'
import { RetroMonth, RetroOverview } from './components/Retro'
import { Settings } from './components/Settings'
import { AreaIcon, Icon } from './components/ui'
import { AREAS, areaOf } from './lib/areas'
import { closePanel, goPath, goTo, useRoute, type Page } from './lib/nav'
import { YEAR } from './lib/progress'
import { isMonth, monthName } from './lib/rich'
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
    return { title: `Jahr ${YEAR}`, front: <><span className="center-year">{YEAR}</span>Dashboard</>, body: <Dashboard /> }
  }
  if (key === 'retro') {
    return { title: 'Retrospektive', ton: 'blau', front: <><Icon name="retro" size={34} />Retrospektive</>, body: <RetroOverview /> }
  }
  const [type, ...rest] = key.split('.')
  const id = rest.join('.')
  if (type === 'monat' && isMonth(id)) {
    return { title: `${monthName(id)} ${YEAR}`, ton: 'blau', front: monthName(id), body: <RetroMonth id={id} /> }
  }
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

  // Pfad oben: Seite → Bereich → Ziel. Der Bereich steht auch da, wenn das Ziel direkt geöffnet wurde.
  const base = page === 'board' ? [] : [page]
  const crumbs = [{ label: NAV.find((n) => n.page === page)!.label, path: base as string[] }]
  panels.forEach((key, i) => {
    const goal = key.startsWith('ziel.') && data.goals.find((g) => `ziel.${g.id}` === key)
    const parent = goal ? `bereich.${goal.area}` : key.startsWith('monat.') ? 'retro' : null
    if (parent && !panels.slice(0, i).includes(parent)) {
      crumbs.push({ label: panelFor(parent, data)!.title, path: [...base, ...panels.slice(0, i), parent] })
    }
    crumbs.push({ label: panelFor(key, data)!.title, path: [...base, ...panels.slice(0, i + 1)] })
  })

  // Sprung über mehrere Ebenen: Nur die oberste Fläche dreht sich zu, direkt auf den Ausgangspunkt der untersten
  const leaving = stack.slice(stack.findLastIndex((k) => panels.includes(k)) + 1)
  const visible = stack.filter((k) => !leaving.includes(k) || k === leaving.at(-1))

  const anyOpen = panels.length > 0
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      const el = document.activeElement as HTMLElement | null
      // Im Text beendet Escape nur das Schreiben
      if (e.key === 'Escape' && el?.isContentEditable) el.blur()
      else if (e.key === 'Escape' && anyOpen && !document.querySelector('dialog[open]')) closePanel()
    }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [anyOpen])

  const syncText = { idle: 'Gespeichert', busy: 'Speichert …', offline: 'Offline', error: 'Nicht gespeichert' }[sync.status]

  return (
    <>
      <header className="kopf">
        <nav aria-label="Pfad">
          <ol className="pfad">
            {crumbs.map((c, i) => (
              <Fragment key={c.path.join('/')}>
                {i > 0 && <li className="pfad-pfeil" aria-hidden="true">›</li>}
                <li>
                  <button type="button" aria-current={i === crumbs.length - 1 ? 'page' : undefined} onClick={() => goPath(c.path)}>{c.label}</button>
                </li>
              </Fragment>
            ))}
          </ol>
        </nav>
        {mode === 'demo'
          ? <button type="button" className="badge" data-tief={anyOpen || undefined} onClick={() => goTo('einstellungen')}>Testversion<span className="nur-breit"> · Beispieldaten</span></button>
          : <button type="button" className="badge" data-tief={anyOpen || undefined} onClick={() => useStore.getState().syncNow()}>{syncText}</button>}
      </header>

      <div key={page} className={`ebene ebene-${page}`} inert={anyOpen}>
        <div className="szene-zoom" data-covered={anyOpen || undefined}>
          <h1 className="sr">{NAV.find((n) => n.page === page)!.label} {YEAR}</h1>
          <main>
            {page === 'board' && <MindMap />}
            {page === 'dashboard' && <Dashboard />}
            {page === 'einstellungen' && <Settings />}
          </main>
        </div>
      </div>

      {visible.map((key, i) => {
        const p = panelFor(key, data)
        if (!p) return null
        const landing = key === leaving.at(-1) ? leaving[0] : key
        return (
          <FlipPanel
            key={key}
            id={key}
            ton={p.ton}
            title={p.title}
            front={panelFor(landing, data)?.front ?? p.front}
            landing={landing}
            closing={!panels.includes(key)}
            covered={visible.slice(i + 1).some((k) => panels.includes(k))}
            onClosed={() => setShown((s) => s.filter((k) => k !== key && panels.includes(k)))}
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
