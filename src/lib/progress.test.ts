import { describe, expect, it } from 'vitest'
import type { AreaId } from '../types'
import { AREAS } from './areas'
import { demoData, DEMO_TODAY } from './demo'
import { layout, type Box } from './layout'
import { activity, elapsed, goalsOf, meanProgress, planAt, progressAt, samples, statusOf, summary, valueAt } from './progress'

const d = demoData()
const g = (title: string) => d.goals.find((x) => x.title === title)!

describe('Fortschritt', () => {
  it('rechnet Schritte, Summe und Stand', () => {
    expect(progressAt(d, g('Sommerurlaub planen'), DEMO_TODAY)).toBeCloseTo(4 / 5)
    expect(progressAt(d, g('Sparplan besparen'), DEMO_TODAY)).toBeCloseTo(0.5)
    expect(progressAt(d, g('Depotwert'), DEMO_TODAY)).toBeCloseTo(2800 / 6000)
  })
  it('kennt den Stand in der Vergangenheit und bleibt zwischen 0 und 1', () => {
    expect(progressAt(d, g('Sparplan besparen'), '2027-01-13')).toBe(0)
    expect(progressAt({ ...d, entries: [] }, g('Depotwert'), DEMO_TODAY)).toBe(0)
    const over = { ...g('Sparplan besparen'), target: 100 }
    expect(progressAt(d, over, DEMO_TODAY)).toBe(1)
    expect(statusOf(d, over, DEMO_TODAY)).toBe('erreicht')
  })
  it('kann auch sinkende Werte (z. B. Restschuld)', () => {
    const goal = { ...g('Depotwert'), start: 20000, target: 10000 }
    expect(progressAt(d, goal, DEMO_TODAY)).toBeCloseTo(0.72)
  })
  it('plant Schritte nach Termin und den Rest gleichmäßig', () => {
    expect(planAt(d, g('Sommerurlaub planen'), DEMO_TODAY)).toBeCloseTo(4 / 5)
    expect(planAt(d, g('Sparplan besparen'), '2027-12-31')).toBe(1)
  })
  it('zählt gelesene Seiten: fertige Bücher ganz, angefangene anteilig', () => {
    const lesen = g('Bücher lesen')
    expect(valueAt(d, lesen, DEMO_TODAY)).toBeCloseTo(3 + 135 / 210)
    expect(progressAt(d, lesen, DEMO_TODAY)).toBeCloseTo((3 + 135 / 210) / 8)
    expect(progressAt(d, lesen, '2027-01-12')).toBeCloseTo(140 / 320 / 8)
    expect(summary(d, lesen, DEMO_TODAY)).toBe('3 von 8 Büchern fertig · 1.195 Seiten gelesen')
    // Seitenzahl nachträglich verkleinert: nie mehr als 100 %
    const smaller = { ...d, books: d.books.map((b) => ({ ...b, pages: 100 })) }
    expect(valueAt(smaller, lesen, DEMO_TODAY)).toBe(4)
  })
  it('läuft ohne Ziele und vor Jahresbeginn', () => {
    expect(meanProgress(d, [], DEMO_TODAY)).toBe(0)
    expect(elapsed('2026-12-31')).toBe(0)
    expect(samples('2026-12-31')).toEqual([])
    expect(activity(d, goalsOf(d)).slice(6)).toEqual([0, 0, 0, 0, 0, 0])
  })
})

describe('Mindmap', () => {
  const overlap = (a: Box, b: Box) =>
    a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1
  for (const [w, h] of [[1440, 760], [1100, 640], [1920, 940], [768, 900], [375, 700], [320, 560]]) {
    for (const n of [0, 1, 2, 3, 4, 5, 6, 9]) {
      it(`${w}×${h} mit ${n} Zielen: nichts überlappt oder ragt heraus`, () => {
        const l = layout(w, h, Object.fromEntries(AREAS.map((a) => [a.id, n])) as Record<AreaId, number>)
        const all = [l.center, l.year, l.retro, ...l.areas.flatMap((a) => [a.sun, ...a.goals])]
        for (const [i, a] of all.entries()) {
          expect(a.x).toBeGreaterThanOrEqual(0)
          expect(a.y).toBeGreaterThanOrEqual(0)
          expect(a.x + a.w).toBeLessThanOrEqual(w)
          expect(a.y + a.h).toBeLessThanOrEqual(l.height)
          for (const b of all.slice(i + 1)) expect(overlap(a, b), JSON.stringify([a, b])).toBe(false)
        }
      })
    }
  }
})
