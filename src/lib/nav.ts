// Navigation über den Hash: #/<seite>/<fläche>/<fläche>. Jede geöffnete Fläche ist ein Verlaufseintrag,
// damit „Zurück“ am Handy genau eine Fläche schließt.
import { useSyncExternalStore } from 'react'

export type Page = 'board' | 'dashboard' | 'einstellungen'
const PAGES: Page[] = ['dashboard', 'einstellungen']

const parts = () => window.location.hash.replace(/^#\/?/, '').split('/').filter(Boolean)

function subscribe(cb: () => void) {
  window.addEventListener('popstate', cb)
  window.addEventListener('hashchange', cb)
  return () => {
    window.removeEventListener('popstate', cb)
    window.removeEventListener('hashchange', cb)
  }
}

export function useRoute(): { page: Page; panels: string[] } {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash)
  void hash
  const p = parts()
  const first = PAGES.includes(p[0] as Page)
  return { page: first ? (p[0] as Page) : 'board', panels: p.slice(first ? 1 : 0) }
}

const depth = () => (window.history.state as { tiefe?: number } | null)?.tiefe ?? 0

function push(list: string[]) {
  window.history.pushState({ tiefe: depth() + 1 }, '', `#/${list.join('/')}`)
  window.dispatchEvent(new PopStateEvent('popstate'))
}

/** Angeklickte Fläche je Panel: Von dort dreht sie sich auf und dorthin zurück */
export const origins = new Map<string, HTMLElement>()

export function openPanel(key: string, el?: HTMLElement) {
  const now = parts()
  if (now.at(-1) === key) return
  // Querverweise (Ziel ↔ Retrospektive): Ist die Fläche weiter unten schon offen, dorthin zurück
  if (now.includes(key)) return goPath(now.slice(0, now.indexOf(key) + 1))
  if (el) origins.set(key, el)
  push([...parts(), key])
}

export function closePanel() {
  if (depth() > 0) window.history.back()
  else {
    window.history.replaceState(null, '', `#/${parts().slice(0, -1).join('/')}`)
    window.dispatchEvent(new PopStateEvent('popstate'))
  }
}

/** Zu einer Stelle im Pfad springen: weiter oben = so viele Schritte zurück, sonst die aktuelle Fläche ersetzen */
export function goPath(wanted: string[]) {
  // Jede Fläche kommt im Pfad nur einmal vor
  const path = wanted.slice(0, wanted.indexOf(wanted.at(-1)!) + 1)
  const now = parts()
  const back = now.length - path.length
  if (back === 0 && path.every((k, i) => k === now[i])) return
  if (back > 0 && depth() >= back && path.every((k, i) => k === now[i])) return window.history.go(-back)
  window.history.replaceState({ tiefe: depth() }, '', `#/${path.join('/')}`)
  window.dispatchEvent(new PopStateEvent('popstate'))
}

export function goTo(page: Page) {
  push(page === 'board' ? [] : [page])
}
