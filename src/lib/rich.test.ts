import { describe, expect, it } from 'vitest'
import { demoData } from './demo'
import { isMonth, linkedGoals, monthRange, openTasks, partsFor, plain, retrosOf, toggleAt } from './rich'

const d = demoData()
const id = (title: string) => d.goals.find((g) => g.title === title)!.id
const mai = d.retros.find((r) => r.id === '2027-05')!.doc
const texts = (title: string) => partsFor(mai, id(title)).map((n) => plain(n).replace(/\s+/g, ' ').trim())

describe('Verknüpfte Teile', () => {
  it('nimmt nur den passenden Stichpunkt', () => {
    expect(texts('Bücher lesen')).toEqual(['Der Familienroman ist durch, das nächste Buch liegt bereit.'])
  })
  it('nimmt bei einer Überschrift den ganzen Abschnitt bis zur nächsten', () => {
    const t = texts('Spieleabende')
    expect(t).toHaveLength(3)
    expect(t[2]).toContain('Freitag')
    expect(t.join()).not.toContain('Überblick')
  })
  it('nimmt aus Tabellen Kopfzeile und passende Zeile', () => {
    const [table] = partsFor(mai, id('Kurs abschließen'))
    expect(table.content).toHaveLength(2)
    expect(plain(table)).toContain('sonntags')
    expect(plain(table)).not.toContain('so weitermachen')
  })
  it('liefert ohne Verknüpfung nichts', () => {
    expect(texts('Depotwert')).toEqual([])
    expect(linkedGoals(mai)).toHaveLength(5)
  })
})

describe('Checkboxen', () => {
  it('findet Offenes und hakt es an der richtigen Stelle ab', () => {
    const [task, ...rest] = openTasks(mai)
    expect(rest).toEqual([])
    expect(plain(task)).toContain('Freitag')
    const next = toggleAt(mai, task.content![0].path)
    expect(openTasks(next)).toEqual([])
    expect(openTasks(mai)).toHaveLength(1)
  })
  it('hakt auch über den Auszug im Ziel ab', () => {
    const list = partsFor(mai, id('Spieleabende')).find((n) => n.type === 'taskList')!
    expect(openTasks(toggleAt(mai, list.content![0].path))).toEqual([])
  })
})

it('Monate und leere Texte', () => {
  expect(monthRange('2027-01')).toEqual({ before: '2026-12-31', end: '2027-01-31' })
  expect(monthRange('2027-02').end).toBe('2027-02-28')
  expect([isMonth('2027-12'), isMonth('2027-13'), isMonth('x')]).toEqual([true, false, false])
  const empty = { ...d.retros[0], id: '2027-06', doc: { type: 'doc', content: [{ type: 'paragraph' }] } }
  expect(retrosOf({ ...d, retros: [...d.retros, empty] }).map((r) => r.id)).toEqual(['2027-05', '2027-04'])
})
