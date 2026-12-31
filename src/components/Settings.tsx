import { useState, type FormEvent } from 'react'
import { useStore } from '../store'
import { FARBEN, getDesign, MUSTER, setDesign, THEMES, type Design } from '../lib/design'
import { Choice } from './ui'

export function Settings() {
  const { mode, connection, sync, connect, disconnect, syncNow, resetDemo } = useStore()
  const [design, set] = useState(getDesign)
  const [form, setForm] = useState({ owner: 'Inzuna-AI', repo: 'visionboard-daten', token: '', device: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const change = (patch: Partial<Design>) => {
    const next = { ...design, ...patch }
    setDesign(next)
    set(next)
  }
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!form.token.trim()) return setError('Bitte füge den Token ein.')
    setBusy(true)
    setError(await connect({ owner: form.owner.trim(), repo: form.repo.trim(), token: form.token.trim(), device: form.device.trim() || 'Gerät' }))
    setBusy(false)
  }
  const field = (key: keyof typeof form, label: string, extra = {}) => (
    <label>{label}<input value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} {...extra} /></label>
  )
  return (
    <div className="settings">
      <section className="glas">
        <h3>Aussehen auf diesem Gerät</h3>
        <div className="field">Farbe<Choice label="Farbe" options={FARBEN} value={design.farbe} onChange={(farbe) => change({ farbe })} /></div>
        <div className="field">Hintergrund<Choice label="Hintergrund" options={MUSTER} value={design.muster} onChange={(muster) => change({ muster })} /></div>
        <div className="field">Darstellung<Choice label="Darstellung" options={THEMES} value={design.theme} onChange={(theme) => change({ theme })} /></div>
      </section>
      {mode === 'live' ? (
        <section className="glas">
          <h3>Daten</h3>
          <p>Verbunden mit {connection?.owner}/{connection?.repo}</p>
          <p className="muted">
            {sync.error ?? (sync.status === 'offline' ? 'Offline. Änderungen werden später gespeichert.' : sync.lastSyncAt ? `Zuletzt abgeglichen um ${new Date(sync.lastSyncAt).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr` : 'Wird abgeglichen …')}
          </p>
          <div className="actions actions-start">
            <button type="button" className="btn btn-main" onClick={syncNow}>Jetzt abgleichen</button>
            <button type="button" className="btn" onClick={() => window.confirm('Token von diesem Gerät entfernen? Die Daten auf GitHub bleiben erhalten. Noch nicht abgeglichene Änderungen gehen verloren.') && disconnect()}>Token entfernen</button>
          </div>
        </section>
      ) : (
        <>
          <section className="glas">
            <h3>Echte Daten verbinden</h3>
            <p className="muted">Wie beim Organizer: Die Ziele liegen im privaten Repository. Der Token bleibt nur auf diesem Gerät. Nach dem Verbinden startet das Board leer.</p>
            <form onSubmit={submit}>
              <div className="fields">
                {field('owner', 'GitHub-Konto', { autoCapitalize: 'none' })}
                {field('repo', 'Daten-Repository', { autoCapitalize: 'none' })}
              </div>
              {field('token', 'Token', { type: 'password', autoComplete: 'off' })}
              {field('device', 'Name dieses Geräts', { placeholder: 'z. B. Lenas Handy' })}
              {error && <p className="error" role="alert">{error}</p>}
              <div className="actions"><button className="btn btn-main" disabled={busy}>{busy ? 'Wird verbunden …' : 'Verbinden'}</button></div>
            </form>
          </section>
          <section className="glas">
            <h3>Testversion</h3>
            <p className="muted">Du siehst erfundene Beispieldaten mit dem Stand 30.06.2027. Deine Änderungen bleiben nur auf diesem Gerät.</p>
            <div className="actions actions-start"><button type="button" className="btn" onClick={() => window.confirm('Alle Änderungen an den Beispieldaten verwerfen?') && resetDemo()}>Beispieldaten zurücksetzen</button></div>
          </section>
        </>
      )}
    </div>
  )
}
