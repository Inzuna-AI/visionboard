// Datenmodell von data.json. Jeder Datensatz hat id, updatedAt und deleted (Tombstone), siehe lib/merge.ts

export type AreaId = 'familie' | 'lena' | 'christoph' | 'aktien' | 'immobilien'

export interface BaseRecord {
  id: string
  updatedAt: string
  deleted: boolean
}

/** Leitgedanke je Bereich; id = AreaId */
export interface AreaRecord extends BaseRecord {
  motto: string
}

/**
 * schritte: Fortschritt = erledigte Schritte
 * summe:    Einträge werden addiert (z. B. gelaufene Kilometer)
 * lesen:    Bücher mit Seitenzahl; target = Anzahl Bücher, angefangene zählen anteilig
 * stand:    der letzte Eintrag zählt (z. B. Kontostand), von start bis target
 */
export type GoalKind = 'schritte' | 'summe' | 'stand' | 'lesen'

export interface Goal extends BaseRecord {
  area: AreaId
  title: string
  note: string
  kind: GoalKind
  unit: string
  start: number
  target: number
  /** JJJJ-MM-TT */
  due: string
  sortOrder: number
}

export interface Step extends BaseRecord {
  goalId: string
  title: string
  due: string | null
  /** JJJJ-MM-TT oder null = offen */
  doneAt: string | null
  sortOrder: number
}

export interface Book extends BaseRecord {
  goalId: string
  title: string
  pages: number
  sortOrder: number
}

export interface Entry extends BaseRecord {
  goalId: string
  /** Nur bei Lesezielen: value ist dann die erreichte Seite in diesem Buch */
  bookId?: string
  date: string
  value: number
  note: string
}

/** Knoten des formatierten Textes (Format des Editors TipTap) */
export interface RichNode {
  type: string
  attrs?: Record<string, unknown>
  content?: RichNode[]
  text?: string
  marks?: Array<{ type: string }>
}

/** Retrospektive eines Monats; id = JJJJ-MM. Verknüpfte Ziele stehen als Knoten „ziel“ im Text */
export interface Retro extends BaseRecord {
  doc: RichNode
}

export interface DataFile {
  schemaVersion: 1
  areas: AreaRecord[]
  goals: Goal[]
  steps: Step[]
  books: Book[]
  entries: Entry[]
  retros: Retro[]
}

export const COLLECTIONS = ['areas', 'goals', 'steps', 'books', 'entries', 'retros'] as const
