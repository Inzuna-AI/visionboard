// Frei erfundene Beispieldaten für die Testversion. Hier gehören nie echte Ziele oder Beträge hinein:
// Dieses Repository ist öffentlich.
import type { AreaId, DataFile, GoalKind } from '../types'
import { emptyData } from './merge'

/** Gezeigter Stand der Testversion, damit Diagramme und Balken schon etwas zeigen */
export const DEMO_TODAY = '2027-06-30'

export function demoData(): DataFile {
  const d = emptyData()
  const base = { updatedAt: '2027-01-01T00:00:00.000Z', deleted: false }
  const mottos: Record<AreaId, string> = {
    familie: 'Mehr gemeinsame Zeit, weniger Termine.',
    lena: 'Dranbleiben und Neues lernen.',
    christoph: 'Fit bleiben und den Kopf frei bekommen.',
    aktien: 'Regelmäßig statt hektisch.',
    immobilien: 'Gut vorbereitet zum passenden Objekt.',
  }
  for (const [id, motto] of Object.entries(mottos)) d.areas.push({ ...base, id, motto })

  let n = 0
  const goal = (area: AreaId, title: string, kind: GoalKind, unit: string, start: number, target: number, due: string, note = '') => {
    const id = `beispiel-${++n}`
    d.goals.push({ ...base, id, area, title, note, kind, unit, start, target, due: `2027-${due}`, sortOrder: n })
    return id
  }
  const steps = (goalId: string, list: Array<[string, string, string?]>) =>
    list.forEach(([title, due, done], i) =>
      d.steps.push({
        ...base, id: `${goalId}-s${i}`, goalId, title, sortOrder: i,
        due: `2027-${due}`, doneAt: done ? `2027-${done}` : null,
      }),
    )
  /** Werte je Monat, jeweils am 14. eingetragen */
  const monthly = (goalId: string, values: number[]) =>
    values.forEach((value, i) =>
      d.entries.push({ ...base, id: `${goalId}-e${i}`, goalId, value, note: '', date: `2027-${String(i + 1).padStart(2, '0')}-14` }),
    )

  steps(goal('familie', 'Sommerurlaub planen', 'schritte', '', 0, 0, '07-15'), [
    ['Reiseziel festlegen', '01-31', '01-24'],
    ['Unterkunft buchen', '02-28', '02-20'],
    ['Anreise klären', '04-30', '05-04'],
    ['Packliste schreiben', '06-30', '06-26'],
    ['Koffer packen', '07-15'],
  ])
  monthly(goal('familie', 'Gemeinsame Ausflüge', 'summe', 'Ausflüge', 0, 12, '12-31'), [1, 0, 1, 2, 2, 1])
  monthly(goal('familie', 'Spieleabende', 'summe', 'Abende', 0, 40, '12-31'), [4, 3, 2, 2, 1, 2])

  monthly(goal('lena', 'Regelmäßig Sport', 'summe', 'Einheiten', 0, 100, '12-31'), [9, 8, 10, 7, 9, 8])
  const lesen = goal('lena', 'Bücher lesen', 'lesen', 'Bücher', 0, 8, '12-31')
  // Je Buch: Seitenzahl und erreichte Seite an bestimmten Tagen
  const books: Array<[string, number, Array<[string, number]>]> = [
    ['Krimi vom Flohmarkt', 320, [['01-12', 140], ['01-30', 320]]],
    ['Reisebericht', 260, [['02-15', 120], ['03-06', 260]]],
    ['Familienroman', 480, [['03-28', 150], ['04-20', 360], ['05-09', 480]]],
    ['Sachbuch Garten', 210, [['05-30', 60], ['06-24', 135]]],
    ['Kurzgeschichten', 180, []],
  ]
  books.forEach(([title, pages, read], i) => {
    const bookId = `${lesen}-b${i}`
    d.books.push({ ...base, id: bookId, goalId: lesen, title, pages, sortOrder: i })
    read.forEach(([date, value], k) =>
      d.entries.push({ ...base, id: `${bookId}-e${k}`, goalId: lesen, bookId, date: `2027-${date}`, value, note: '' }))
  })
  steps(goal('lena', 'Kurs abschließen', 'schritte', '', 0, 0, '10-31'), [
    ['Kurs auswählen', '02-15', '02-10'],
    ['Anmelden', '03-01', '02-27'],
    ['Erste Hälfte', '06-15'],
    ['Zweite Hälfte', '09-30'],
    ['Abschluss', '10-31'],
  ])

  monthly(goal('christoph', 'Laufen gehen', 'summe', 'km', 0, 500, '12-31'), [28, 35, 42, 50, 55, 48])
  steps(goal('christoph', 'Weiterbildung', 'schritte', '', 0, 0, '11-30'), [
    ['Thema festlegen', '01-31', '01-20'],
    ['Unterlagen besorgen', '03-15', '03-10'],
    ['Halbzeit', '06-30', '06-21'],
    ['Prüfung', '11-30'],
  ])
  monthly(goal('christoph', 'Handyfreie Abende', 'summe', 'Abende', 0, 50, '12-31'), [2, 3, 1, 2, 3, 2])

  monthly(goal('aktien', 'Sparplan besparen', 'summe', '€', 0, 6000, '12-31'), [500, 500, 500, 500, 500, 500])
  monthly(goal('aktien', 'Depotwert', 'stand', '€', 10000, 16000, '12-31'), [10400, 10900, 10700, 11600, 12100, 12800])
  steps(goal('aktien', 'Finanzwissen ausbauen', 'schritte', '', 0, 0, '09-30'), [
    ['Buch 1 lesen', '03-31', '03-18'],
    ['Podcast-Reihe hören', '05-31', '06-05'],
    ['Buch 2 lesen', '09-30'],
  ])

  monthly(goal('immobilien', 'Objekte besichtigen', 'summe', 'Objekte', 0, 10, '12-31'), [0, 1, 1, 0, 1, 1])
  monthly(goal('immobilien', 'Eigenkapital aufbauen', 'stand', '€', 20000, 30000, '12-31'), [20700, 21500, 22400, 23200, 24100, 25200])
  steps(goal('immobilien', 'Finanzierung vorbereiten', 'schritte', '', 0, 0, '08-31'), [
    ['Unterlagen sammeln', '02-28', '02-25'],
    ['Budget berechnen', '03-31', '04-02'],
    ['Banktermin', '05-31', '05-28'],
    ['Angebote vergleichen', '08-31'],
  ])
  return d
}
