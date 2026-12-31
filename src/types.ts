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
 * stand:    der letzte Eintrag zählt (z. B. Kontostand), von start bis target
 */
export type GoalKind = 'schritte' | 'summe' | 'stand'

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

export interface Entry extends BaseRecord {
  goalId: string
  date: string
  value: number
  note: string
}

export interface DataFile {
  schemaVersion: 1
  areas: AreaRecord[]
  goals: Goal[]
  steps: Step[]
  entries: Entry[]
}

export const COLLECTIONS = ['areas', 'goals', 'steps', 'entries'] as const
