// Sync mit data.json im privaten Daten-Repo (gleiches Prinzip wie im Organizer):
// lesen mit ETag, schreiben mit SHA, ~2 s bündeln, bei Konflikt zusammenführen und erneut versuchen.
import type { DataFile } from '../types'
import { describeError, isConflict, NetworkError, readFile, writeFile, type RepoConfig } from './github'
import { mergeData, normalize, prune, serialize } from './merge'

export const DATA_PATH = 'data.json'

export type SyncStatus = 'idle' | 'busy' | 'offline' | 'error'
export interface SyncState {
  status: SyncStatus
  error: string | null
  lastSyncAt: string | null
}
export interface Cache {
  data: DataFile
  sha: string | null
  etag: string | null
  dirty: boolean
}
export interface SyncApi {
  readFile: typeof readFile
  writeFile: typeof writeFile
}

export class SyncEngine {
  private rev = 0
  private running: Promise<void> | null = null
  private again = false
  private timer: ReturnType<typeof setTimeout> | undefined
  private poll: ReturnType<typeof setInterval> | undefined
  private stopped = false

  constructor(
    private readonly config: RepoConfig,
    private readonly device: string,
    private cache: Cache,
    private readonly onCache: (c: Cache) => void,
    private readonly onState: (s: Partial<SyncState>) => void,
    private readonly api: SyncApi = { readFile, writeFile },
  ) {}

  update(fn: (d: DataFile) => DataFile): void {
    this.rev++
    this.set({ data: fn(this.cache.data), dirty: true })
    clearTimeout(this.timer)
    this.timer = setTimeout(() => void this.sync(), 2000)
  }

  sync(): Promise<void> {
    if (this.running) {
      this.again = true
      return this.running
    }
    this.running = (async () => {
      do {
        this.again = false
        await this.once()
      } while (this.again && !this.stopped)
      this.running = null
    })()
    return this.running
  }

  private async once(): Promise<void> {
    clearTimeout(this.timer)
    this.onState({ status: 'busy', error: null })
    try {
      for (let attempt = 0; attempt < 3; attempt++) {
        const rev = this.rev
        const res = await this.api.readFile(this.config, DATA_PATH, this.cache.etag)
        if (this.stopped) return
        if (res.kind === 'ok') {
          let remote: DataFile
          try {
            remote = normalize(res.text.trim() ? JSON.parse(res.text) : {})
          } catch (e) {
            throw e instanceof SyntaxError ? new Error('data.json im Daten-Repo ist kein gültiges JSON.') : e
          }
          this.set({ data: mergeData(this.cache.data, remote), sha: res.sha, etag: res.etag })
        } else if (res.kind === 'missing') {
          this.set({ sha: null, etag: null, dirty: true })
        }
        if (!this.cache.dirty) return this.done()
        try {
          const { sha } = await this.api.writeFile(
            this.config,
            DATA_PATH,
            serialize(prune(this.cache.data)),
            this.cache.sha,
            `update von ${this.device}`,
          )
          if (this.stopped) return
          // Kam während des Speicherns etwas dazu, gleich noch einmal
          const clean = this.rev === rev
          this.set({ sha, etag: null, dirty: !clean })
          if (!clean) this.again = true
          return this.done()
        } catch (e) {
          if (!isConflict(e)) throw e
          this.set({ etag: null })
        }
      }
      throw new Error('Speichern nach mehreren Versuchen fehlgeschlagen. Es wird später erneut versucht.')
    } catch (e) {
      if (e instanceof NetworkError) this.onState({ status: 'offline' })
      else this.onState({ status: 'error', error: describeError(e) })
    }
  }

  private done() {
    this.onState({ status: 'idle', error: null, lastSyncAt: new Date().toISOString() })
  }

  private set(patch: Partial<Cache>) {
    this.cache = { ...this.cache, ...patch }
    this.onCache(this.cache)
  }

  private readonly onVisible = () => {
    if (document.visibilityState === 'visible' || this.cache.dirty) void this.sync()
  }
  private readonly onOnline = () => void this.sync()

  start() {
    document.addEventListener('visibilitychange', this.onVisible)
    window.addEventListener('online', this.onOnline)
    this.poll = setInterval(() => {
      if (document.visibilityState === 'visible') void this.sync()
    }, 30_000)
    void this.sync()
  }

  stop() {
    this.stopped = true
    clearTimeout(this.timer)
    clearInterval(this.poll)
    document.removeEventListener('visibilitychange', this.onVisible)
    window.removeEventListener('online', this.onOnline)
  }
}
