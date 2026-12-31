// Farbschema, Muster und Hell/Dunkel wie im Organizer, Einstellung pro Gerät.
import { load, save } from './storage'

export const FARBEN = [
  { key: 'algengruen', label: 'Algengrün', color: '#5a7d63' },
  { key: 'bordeaux', label: 'Bordeaux', color: '#8f2c46' },
  { key: 'blau', label: 'Blau', color: '#33597f' },
] as const
export const MUSTER = [
  { key: 'verlauf', label: 'Verlauf' },
  { key: 'wellen', label: 'Wellen' },
  { key: 'seide', label: 'Seidenlinien' },
  { key: 'facetten', label: 'Facetten' },
] as const
export const THEMES = [
  { key: 'system', label: 'System' },
  { key: 'light', label: 'Hell' },
  { key: 'dark', label: 'Dunkel' },
] as const

export interface Design {
  farbe: string
  muster: string
  theme: string
}

const media = () => window.matchMedia('(prefers-color-scheme: dark)')

/** Ohne eigene Auswahl gilt die Einstellung des Organizers auf diesem Gerät (gleiche Domain) */
function fromOrganizer(key: string): string | null {
  try {
    return JSON.parse(localStorage.getItem(`organizer.pref.${key}`) ?? 'null') as string | null
  } catch {
    return null
  }
}

const pick = (list: ReadonlyArray<{ key: string }>, wanted: unknown, fallback: string) =>
  list.some((x) => x.key === wanted) ? (wanted as string) : fallback

export function getDesign(): Design {
  const own = load<Partial<Design>>('design', {})
  return {
    farbe: pick(FARBEN, own.farbe ?? fromOrganizer('farbe'), 'algengruen'),
    muster: pick(MUSTER, own.muster ?? fromOrganizer('muster'), 'seide'),
    theme: pick(THEMES, own.theme ?? fromOrganizer('theme'), 'system'),
  }
}

export function applyDesign(d: Design = getDesign()) {
  const root = document.documentElement
  const dark = d.theme === 'dark' || (d.theme === 'system' && media().matches)
  root.dataset.farbe = d.farbe
  root.dataset.muster = d.muster
  root.classList.toggle('dark', dark)
  root.style.colorScheme = dark ? 'dark' : 'light'
  const bar = dark ? '#1c1f21' : FARBEN.find((f) => f.key === d.farbe)!.color
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bar)
}

export function setDesign(d: Design) {
  save('design', d)
  applyDesign(d)
}

export function initDesign() {
  applyDesign()
  media().addEventListener('change', () => applyDesign())
}
