// Zentraler Store. „demo“ = Testversion mit Beispieldaten nur auf diesem Gerät,
// „live“ = echte Daten aus dem privaten Daten-Repo.
import { create } from 'zustand'
import type { DataFile } from './types'
import { demoData, DEMO_TODAY } from './lib/demo'
import { checkRepoAccess, describeError, type RepoConfig } from './lib/github'
import { emptyData, normalize } from './lib/merge'
import { load, save } from './lib/storage'
import { SyncEngine, type Cache, type SyncState } from './lib/sync'

export interface Connection extends RepoConfig {
  device: string
}

interface State {
  mode: 'demo' | 'live'
  data: DataFile
  sync: SyncState
  connection: Connection | null
  init: () => void
  update: (fn: (d: DataFile) => DataFile) => void
  syncNow: () => void
  connect: (c: Connection) => Promise<string | null>
  disconnect: () => void
  resetDemo: () => void
}

let engine: SyncEngine | null = null
const idle: SyncState = { status: 'idle', error: null, lastSyncAt: null }

/** Zwischenspeicher einer älteren App-Version um fehlende Listen ergänzen */
function loadDemo(): DataFile {
  const saved = load<DataFile | null>('demo', null)
  return saved ? normalize(saved) : demoData()
}

export const useStore = create<State>()((set, get) => {
  const start = (connection: Connection) => {
    engine?.stop()
    const cache = load<Cache>('cache', { data: emptyData(), sha: null, etag: null, dirty: false })
    cache.data = normalize(cache.data)
    engine = new SyncEngine(
      connection,
      connection.device,
      cache,
      (c) => {
        save('cache', c)
        set({ data: c.data })
      },
      (s) => set({ sync: { ...get().sync, ...s } }),
    )
    set({ mode: 'live', connection, data: cache.data, sync: idle })
    engine.start()
  }
  return {
    mode: 'demo',
    data: loadDemo(),
    sync: idle,
    connection: null,
    init: () => {
      const c = load<Connection | null>('connection', null)
      if (c?.token) start(c)
    },
    update: (fn) => {
      if (get().mode === 'live') return engine?.update(fn)
      const data = fn(get().data)
      save('demo', data)
      set({ data })
    },
    syncNow: () => void engine?.sync(),
    connect: async (c) => {
      try {
        await checkRepoAccess(c)
      } catch (e) {
        return describeError(e)
      }
      const old = load<Connection | null>('connection', null)
      // Anderes Repo: den Zwischenspeicher des alten nicht hineinmischen
      if (old && (old.owner !== c.owner || old.repo !== c.repo)) save('cache', null)
      save('connection', c)
      start(c)
      return null
    },
    disconnect: () => {
      engine?.stop()
      engine = null
      save('connection', null)
      save('cache', null)
      set({ mode: 'demo', connection: null, sync: idle, data: loadDemo() })
    },
    resetDemo: () => {
      save('demo', null)
      set({ data: demoData() })
    },
  }
})

/** Heute nach Ortszeit; in der Testversion der feste Beispielstand */
export function useToday(): string {
  const demo = useStore((s) => s.mode === 'demo')
  const now = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return demo ? DEMO_TODAY : `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`
}

/** Pflichtfelder für neue Datensätze */
export const fresh = () => ({ id: crypto.randomUUID(), updatedAt: new Date().toISOString(), deleted: false })

type Collection = 'areas' | 'goals' | 'steps' | 'books' | 'entries' | 'retros'

/** Datensatz anlegen oder ändern (updatedAt wird gesetzt) */
export function put<C extends Collection>(c: C, record: DataFile[C][number]) {
  const next = { ...record, updatedAt: new Date().toISOString() }
  useStore.getState().update((d) => {
    const list = d[c] as Array<{ id: string }>
    const known = list.some((x) => x.id === next.id)
    return { ...d, [c]: known ? list.map((x) => (x.id === next.id ? next : x)) : [...list, next] }
  })
}

export const remove = <C extends Collection>(c: C, record: DataFile[C][number]) =>
  put(c, { ...record, deleted: true })
