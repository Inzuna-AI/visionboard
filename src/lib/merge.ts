// Zusammenführen: pro Datensatz (id) gewinnt der neuere updatedAt. Gelöschtes bleibt als Tombstone erhalten.
import { COLLECTIONS, type BaseRecord, type DataFile } from '../types'

export const SCHEMA = 1
const TOMBSTONE_DAYS = 30

export function emptyData(): DataFile {
  return { schemaVersion: SCHEMA, areas: [], goals: [], steps: [], books: [], entries: [], retros: [] }
}

/** Fehlende Listen ergänzen; wirft bei Daten einer neueren App-Version. */
export function normalize(raw: unknown): DataFile {
  if (!raw || typeof raw !== 'object') throw new Error('data.json hat ein unbekanntes Format.')
  const r = raw as Partial<DataFile> & { schemaVersion?: number }
  if ((r.schemaVersion ?? 1) > SCHEMA) {
    throw new Error('Die Daten stammen von einer neueren App-Version. Bitte die App neu laden.')
  }
  const d = { ...emptyData(), ...r, schemaVersion: SCHEMA } as DataFile
  for (const c of COLLECTIONS) if (!Array.isArray(d[c])) (d as unknown as Record<string, unknown>)[c] = []
  return d
}

function newer<T extends BaseRecord>(local: T, remote: T): T {
  const l = Date.parse(local.updatedAt) || 0
  const r = Date.parse(remote.updatedAt) || 0
  if (l !== r) return l > r ? local : remote
  return local.deleted ? local : remote
}

function mergeList<T extends BaseRecord>(local: T[], remote: T[]): T[] {
  const mine = new Map(local.map((x) => [x.id, x]))
  const out = remote.map((r) => {
    const l = mine.get(r.id)
    mine.delete(r.id)
    return l ? newer(l, r) : r
  })
  return [...out, ...mine.values()]
}

export function mergeData(local: DataFile, remote: DataFile): DataFile {
  return {
    ...remote,
    areas: mergeList(local.areas, remote.areas),
    goals: mergeList(local.goals, remote.goals),
    steps: mergeList(local.steps, remote.steps),
    books: mergeList(local.books, remote.books),
    entries: mergeList(local.entries, remote.entries),
    retros: mergeList(local.retros, remote.retros),
  }
}

/** Tombstones, die älter als 30 Tage sind, beim Speichern entfernen */
export function prune(d: DataFile, now = Date.now()): DataFile {
  const keep = (x: BaseRecord) =>
    !x.deleted || now - (Date.parse(x.updatedAt) || 0) < TOMBSTONE_DAYS * 86_400_000
  return {
    ...d,
    areas: d.areas.filter(keep),
    goals: d.goals.filter(keep),
    steps: d.steps.filter(keep),
    books: d.books.filter(keep),
    entries: d.entries.filter(keep),
    retros: d.retros.filter(keep),
  }
}

export const serialize = (d: DataFile) => JSON.stringify(d, null, 2) + '\n'
