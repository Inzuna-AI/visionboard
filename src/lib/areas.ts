import type { AreaId } from '../types'

export type Ton = 'gruen' | 'rot' | 'blau'

export interface Area {
  id: AreaId
  name: string
  sub: string
  ton: Ton
}

/** Reihenfolge = Reihenfolge auf dem Handy. Die Töne sind so verteilt, dass Nachbarn sich unterscheiden. */
export const AREAS: Area[] = [
  { id: 'familie', name: 'Familie', sub: 'gemeinsam', ton: 'gruen' },
  { id: 'lena', name: 'Lena', sub: 'persönlich', ton: 'rot' },
  { id: 'christoph', name: 'Christoph', sub: 'persönlich', ton: 'blau' },
  { id: 'aktien', name: 'Aktien', sub: 'Vermögen', ton: 'gruen' },
  { id: 'immobilien', name: 'Immobilien', sub: 'Vermögen', ton: 'rot' },
]

export const areaOf = (id: AreaId): Area => AREAS.find((a) => a.id === id) ?? AREAS[0]
