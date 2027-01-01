import { describe, expect, it } from 'vitest'
import type { DataFile, Goal } from '../types'
import { GitHubError, NetworkError } from './github'
import { emptyData, mergeData, normalize, prune, serialize } from './merge'
import { SyncEngine, type Cache, type SyncApi } from './sync'

const goal = (id: string, title: string, updatedAt: string, deleted = false): Goal => ({
  id, title, updatedAt, deleted, area: 'familie', note: '', kind: 'summe', unit: '', start: 0, target: 1, due: '2027-12-31', sortOrder: 0,
})
const T1 = '2027-01-01T00:00:00Z'
const T2 = '2027-01-02T00:00:00Z'
const file = (...goals: Goal[]): DataFile => ({ ...emptyData(), goals })
const titles = (d: DataFile) => d.goals.map((g) => g.title).sort()

describe('Zusammenführen', () => {
  it('behält Retrospektiven beider Geräte, je Monat den neueren Text', () => {
    const retro = (id: string, text: string, updatedAt: string) => ({ id, updatedAt, deleted: false, doc: { type: 'text', text } })
    const m = mergeData(
      { ...emptyData(), retros: [retro('2027-01', 'neu', T2), retro('2027-02', 'nur hier', T1)] },
      { ...emptyData(), retros: [retro('2027-01', 'alt', T1), retro('2027-03', 'nur dort', T1)] },
    )
    expect(m.retros.map((r) => r.doc.text).sort()).toEqual(['neu', 'nur dort', 'nur hier'])
  })
  it('führt Bücher zusammen und ergänzt sie in alten Daten', () => {
    const book = (id: string) => ({ id, goalId: 'a', title: id, pages: 100, sortOrder: 0, updatedAt: T1, deleted: false })
    const m = mergeData({ ...emptyData(), books: [book('x')] }, { ...emptyData(), books: [book('y')] })
    expect(m.books.map((b) => b.id).sort()).toEqual(['x', 'y'])
    expect(normalize({ schemaVersion: 1, goals: [] }).books).toEqual([])
  })
  it('nimmt je Datensatz den neueren Stand', () => {
    const m = mergeData(file(goal('a', 'alt', T1), goal('b', 'nur hier', T1)), file(goal('a', 'neu', T2)))
    expect(titles(m)).toEqual(['neu', 'nur hier'])
  })
  it('Gelöschtes kommt nicht zurück', () => {
    expect(mergeData(file(goal('a', 'x', T2, true)), file(goal('a', 'x', T1))).goals[0].deleted).toBe(true)
  })
  it('entfernt nur alte Tombstones und lehnt neuere Formate ab', () => {
    const d = file(goal('a', 'weg', T1, true), goal('b', 'bleibt', T1))
    expect(titles(prune(d, Date.parse('2027-03-01')))).toEqual(['bleibt'])
    expect(() => normalize({ schemaVersion: 2 })).toThrow()
  })
})

/** Nachgebautes Daten-Repo */
function repo(initial: DataFile | null) {
  let text = initial && serialize(initial)
  let rev = 1
  const hooks = { beforeWrite: () => {}, offline: false }
  const api: SyncApi = {
    readFile: async (_c, _p, etag) => {
      if (hooks.offline) throw new NetworkError()
      if (text === null) return { kind: 'missing' }
      return etag === `e${rev}` ? { kind: 'not-modified' } : { kind: 'ok', text, sha: `s${rev}`, etag: `e${rev}` }
    },
    writeFile: async (_c, _p, t, sha) => {
      hooks.beforeWrite()
      if (text !== null && sha !== `s${rev}`) throw new GitHubError(409, 'conflict')
      text = t
      rev++
      return { sha: `s${rev}` }
    },
  }
  return { api, hooks, data: () => JSON.parse(text!) as DataFile, set: (d: DataFile) => { text = serialize(d); rev++ } }
}

function client(api: SyncApi) {
  const c = { cache: { data: emptyData(), sha: null, etag: null, dirty: false } as Cache, status: '' }
  const engine = new SyncEngine({ owner: 'o', repo: 'r', token: 't' }, 'Test', c.cache, (x) => { c.cache = x }, (s) => { c.status = s.status ?? c.status }, api)
  return { c, engine }
}

describe('Sync', () => {
  it('legt eine fehlende data.json an', async () => {
    const r = repo(null)
    const { c, engine } = client(r.api)
    await engine.sync()
    expect(r.data()).toEqual(emptyData())
    expect(c.cache.dirty).toBe(false)
  })
  it('führt gleichzeitige Änderungen beider Geräte zusammen', async () => {
    const r = repo(file())
    const { engine } = client(r.api)
    await engine.sync()
    engine.update((d) => ({ ...d, goals: [goal('a', 'von mir', T1)] }))
    let once = true
    r.hooks.beforeWrite = () => {
      if (once) r.set(file(goal('b', 'von dir', T1)))
      once = false
    }
    await engine.sync()
    expect(titles(r.data())).toEqual(['von dir', 'von mir'])
  })
  it('behält Änderungen offline und speichert sie später', async () => {
    const r = repo(file())
    const { c, engine } = client(r.api)
    r.hooks.offline = true
    engine.update((d) => ({ ...d, goals: [goal('a', 'offline', T1)] }))
    await engine.sync()
    expect([c.status, c.cache.dirty]).toEqual(['offline', true])
    r.hooks.offline = false
    await engine.sync()
    expect(titles(r.data())).toEqual(['offline'])
  })
  it('verliert keine Änderung, die während des Speicherns entsteht', async () => {
    const r = repo(file())
    const { c, engine } = client(r.api)
    engine.update((d) => ({ ...d, goals: [goal('a', 'eins', T1)] }))
    let once = true
    r.hooks.beforeWrite = () => {
      if (once) { once = false; engine.update((d) => ({ ...d, goals: [...d.goals, goal('b', 'zwei', T1)] })) }
    }
    await engine.sync()
    expect(titles(r.data())).toEqual(['eins', 'zwei'])
    expect(c.cache.dirty).toBe(false)
  })
})
