// Fortschritt wird immer aus Schritten und Einträgen berechnet, nie gespeichert.
// Dadurch lässt sich jeder Stand in der Vergangenheit zeichnen (Verlauf im Dashboard).
import type { AreaId, Book, DataFile, Goal } from '../types'

export const YEAR = 2027
export const YEAR_START = `${YEAR}-01-01`
export const YEAR_END = `${YEAR}-12-31`

const clamp = (n: number) => Math.min(1, Math.max(0, n))
export const toTime = (d: string) => Date.parse(`${d}T00:00:00Z`)
export const toDate = (t: number) => new Date(t).toISOString().slice(0, 10)

/** Anteil des Zeitraums, der am Tag `date` vorbei ist */
export function elapsed(date: string, from = YEAR_START, to = YEAR_END): number {
  const span = toTime(to) - toTime(from)
  return span <= 0 ? 1 : clamp((toTime(date) - toTime(from)) / span)
}

export const live = <T extends { deleted: boolean }>(list: T[]) => list.filter((x) => !x.deleted)

export const goalsOf = (d: DataFile, area?: AreaId) =>
  live(d.goals)
    .filter((g) => !area || g.area === area)
    .sort((a, b) => a.sortOrder - b.sortOrder)

export const stepsOf = (d: DataFile, id: string) =>
  live(d.steps)
    .filter((s) => s.goalId === id)
    .sort((a, b) => a.sortOrder - b.sortOrder)

export const entriesOf = (d: DataFile, id: string) =>
  live(d.entries)
    .filter((e) => e.goalId === id)
    .sort((a, b) => a.date.localeCompare(b.date) || a.updatedAt.localeCompare(b.updatedAt))

export const booksOf = (d: DataFile, id: string) =>
  live(d.books)
    .filter((b) => b.goalId === id)
    .sort((a, b) => a.sortOrder - b.sortOrder)

/** Erreichte Seite in einem Buch */
export const pageAt = (d: DataFile, b: Book, date: string) =>
  Math.min(b.pages, entriesOf(d, b.goalId).filter((e) => e.bookId === b.id && e.date <= date).at(-1)?.value ?? 0)

/** Aktueller Wert: erledigte Schritte, gelesene Bücher (anteilig), Summe oder letzter Stand */
export function valueAt(d: DataFile, g: Goal, date: string): number {
  if (g.kind === 'schritte') return stepsOf(d, g.id).filter((s) => s.doneAt && s.doneAt <= date).length
  if (g.kind === 'lesen') return booksOf(d, g.id).reduce((sum, b) => sum + pageAt(d, b, date) / b.pages, 0)
  const e = entriesOf(d, g.id).filter((x) => x.date <= date)
  if (g.kind === 'summe') return e.reduce((sum, x) => sum + x.value, 0)
  return e.at(-1)?.value ?? g.start
}

export const targetOf = (d: DataFile, g: Goal) =>
  g.kind === 'schritte' ? stepsOf(d, g.id).length : g.target

/** Fortschritt 0..1 */
export function progressAt(d: DataFile, g: Goal, date: string): number {
  const v = valueAt(d, g, date)
  const target = targetOf(d, g)
  const from = g.kind === 'stand' ? g.start : 0
  return target === from ? 0 : clamp((v - from) / (target - from))
}

/** Plan 0..1: Schritte nach ihrem Termin, alles andere gleichmäßig bis zum Zieldatum */
export function planAt(d: DataFile, g: Goal, date: string): number {
  if (g.kind === 'schritte') {
    const steps = stepsOf(d, g.id)
    return steps.length ? steps.filter((s) => (s.due ?? g.due) <= date).length / steps.length : 0
  }
  return elapsed(date, YEAR_START, g.due)
}

const mean = (n: number[]) => (n.length ? n.reduce((a, b) => a + b, 0) / n.length : 0)

/** Durchschnitt über mehrere Ziele, jedes Ziel zählt gleich viel */
export const meanProgress = (d: DataFile, goals: Goal[], date: string) => mean(goals.map((g) => progressAt(d, g, date)))
export const meanPlan = (d: DataFile, goals: Goal[], date: string) => mean(goals.map((g) => planAt(d, g, date)))

export type Status = 'erreicht' | 'plan' | 'knapp' | 'zurueck'
export const STATUS: Record<Status, { label: string; icon: string }> = {
  erreicht: { label: 'Erreicht', icon: '★' },
  plan: { label: 'Im Plan', icon: '✓' },
  knapp: { label: 'Etwas zurück', icon: '!' },
  zurueck: { label: 'Zurück', icon: '▼' },
}

export function statusOf(d: DataFile, g: Goal, date: string): Status {
  const p = progressAt(d, g, date)
  if (p >= 1) return 'erreicht'
  const gap = planAt(d, g, date) - p
  return gap <= 0.05 ? 'plan' : gap <= 0.2 ? 'knapp' : 'zurueck'
}

/** Stützstellen für den Verlauf: 1. und 16. jedes Monats, dazu `until` */
export function samples(until: string): string[] {
  const out: string[] = []
  for (let m = 1; m <= 12; m++) {
    for (const day of ['01', '16']) {
      const s = `${YEAR}-${String(m).padStart(2, '0')}-${day}`
      if (s < until) out.push(s)
    }
  }
  if (until >= YEAR_START) out.push(until)
  return out
}

/** Stützstellen der Planlinie: ganzes Jahr, dazu heute, damit Ist und Plan am selben Tag vergleichbar sind */
export const planSamples = (today: string) =>
  [...new Set([...samples(YEAR_END), ...samples(today).slice(-1)])].sort()

/** Einträge und erledigte Schritte je Monat (12 Werte) */
export function activity(d: DataFile, goals: Goal[]): number[] {
  const ids = new Set(goals.map((g) => g.id))
  const out = Array<number>(12).fill(0)
  const add = (date: string) => {
    if (date.startsWith(`${YEAR}-`)) out[Number(date.slice(5, 7)) - 1]++
  }
  live(d.steps).forEach((s) => ids.has(s.goalId) && s.doneAt && add(s.doneAt))
  live(d.entries).forEach((e) => ids.has(e.goalId) && add(e.date))
  return out
}

export const pct = (n: number) => `${Math.round(n * 100)} %`
export const num = (n: number) => n.toLocaleString('de-DE', { maximumFractionDigits: 1 })
export const amount = (n: number, unit: string) => `${num(n)}${unit ? ` ${unit}` : ''}`
export const day = (d: string) => `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}`
export const MONTHS = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez']

/** Stand in Worten, z. B. „4 von 12 Büchern fertig · 1.240 Seiten gelesen“ */
export function summary(d: DataFile, g: Goal, date: string): string {
  if (g.kind === 'schritte') return `${valueAt(d, g, date)} von ${targetOf(d, g)} Schritten erledigt`
  if (g.kind === 'lesen') {
    const books = booksOf(d, g.id)
    const pages = books.reduce((sum, b) => sum + pageAt(d, b, date), 0)
    const done = books.filter((b) => pageAt(d, b, date) >= b.pages).length
    return `${done} von ${num(g.target)} ${g.target === 1 ? 'Buch' : 'Büchern'} fertig · ${num(pages)} Seiten gelesen`
  }
  return `${num(valueAt(d, g, date))} von ${amount(g.target, g.unit)}`
}
