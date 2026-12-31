import { useEffect, useRef, useState, type FormEvent } from 'react'
import { fresh, put, useStore } from '../store'
import type { AreaId, Goal, GoalKind } from '../types'
import { AREAS } from '../lib/areas'
import { goalsOf, YEAR_END } from '../lib/progress'
import { Choice } from './ui'

const KINDS: Array<{ key: GoalKind; label: string; help: string }> = [
  { key: 'schritte', label: 'Schritte', help: 'Eine Liste zum Abhaken, z. B. Urlaub planen' },
  { key: 'summe', label: 'Sammeln', help: 'Einträge werden addiert, z. B. gelaufene Kilometer' },
  { key: 'lesen', label: 'Lesen', help: 'Bücher mit Seitenzahl. Angefangene Bücher zählen anteilig' },
  { key: 'stand', label: 'Stand', help: 'Der letzte Wert zählt, z. B. ein Kontostand' },
]

/** Zahl in deutscher Schreibweise: 1.234,5 */
export function parseNum(s: string): number {
  const t = s.trim().replace(/\s/g, '')
  return t ? Number(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t.replace(/\.(?=\d{3}(\D|$))/g, '')) : NaN
}

export function GoalForm({ goal, area, onClose }: { goal?: Goal; area?: AreaId; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const data = useStore((s) => s.data)
  const [title, setTitle] = useState(goal?.title ?? '')
  const [where, setWhere] = useState<AreaId>(goal?.area ?? area ?? 'familie')
  const [kind, setKind] = useState<GoalKind>(goal?.kind ?? 'schritte')
  const [unit, setUnit] = useState(goal?.unit ?? '')
  const [start, setStart] = useState(goal ? String(goal.start).replace('.', ',') : '0')
  const [target, setTarget] = useState(goal?.target ? String(goal.target).replace('.', ',') : '')
  const [due, setDue] = useState(goal?.due ?? YEAR_END)
  const [note, setNote] = useState(goal?.note ?? '')
  const [list, setList] = useState('')
  const [error, setError] = useState('')

  useEffect(() => ref.current?.showModal(), [])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const t = parseNum(target)
    const s = kind === 'stand' ? parseNum(start) : 0
    if (!title.trim()) return setError('Bitte gib dem Ziel einen Namen.')
    if ((kind === 'summe' || kind === 'lesen') && !(t > 0)) return setError('Bitte gib als Zielwert eine Zahl über 0 ein.')
    if (kind === 'stand' && (Number.isNaN(t) || Number.isNaN(s) || s === t)) {
      return setError('Start- und Zielwert müssen zwei verschiedene Zahlen sein.')
    }
    const base = goal ?? { ...fresh(), sortOrder: Math.max(0, ...goalsOf(data).map((g) => g.sortOrder)) + 1 }
    put('goals', {
      ...base, area: where, title: title.trim(), note: note.trim(), kind,
      unit: kind === 'schritte' ? '' : kind === 'lesen' ? 'Bücher' : unit.trim(), start: s, target: kind === 'schritte' ? 0 : t, due: due || YEAR_END,
    })
    if (!goal && kind === 'schritte') {
      list.split('\n').map((x) => x.trim()).filter(Boolean).forEach((x, i) =>
        put('steps', { ...fresh(), goalId: base.id, title: x, due: null, doneAt: null, sortOrder: i }))
    }
    onClose()
  }

  return (
    <dialog ref={ref} className="dialog" onClose={onClose} aria-labelledby="form-titel">
      <form onSubmit={submit} noValidate>
        <h2 id="form-titel">{goal ? 'Ziel bearbeiten' : 'Neues Ziel'}</h2>
        <label>Ziel<input value={title} onChange={(e) => setTitle(e.target.value)} autoFocus /></label>
        <div className="field">Bereich
          <Choice label="Bereich" options={AREAS.map((a) => ({ key: a.id, label: a.name }))} value={where} onChange={(k) => setWhere(k as AreaId)} />
        </div>
        {!goal && (
          <div className="field">So messen wir den Fortschritt
            <Choice label="Art" options={KINDS} value={kind} onChange={(k) => setKind(k as GoalKind)} />
            <small>{KINDS.find((k) => k.key === kind)!.help}</small>
          </div>
        )}
        {kind === 'lesen' && (
          <label>Wie viele Bücher sollen es werden?<input inputMode="numeric" value={target} onChange={(e) => setTarget(e.target.value)} /></label>
        )}
        {(kind === 'summe' || kind === 'stand') && (
          <div className="fields">
            {kind === 'stand' && <label>Startwert<input inputMode="decimal" value={start} onChange={(e) => setStart(e.target.value)} /></label>}
            <label>Zielwert<input inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} /></label>
            <label>Einheit<input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="km, €, Bücher" /></label>
          </div>
        )}
        {!goal && kind === 'schritte' && (
          <label>Schritte, einer pro Zeile<textarea rows={4} value={list} onChange={(e) => setList(e.target.value)} /></label>
        )}
        <label>Erreicht bis<input type="date" value={due} onChange={(e) => setDue(e.target.value)} /></label>
        <label>Notiz<textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions">
          <button type="button" className="btn" onClick={onClose}>Abbrechen</button>
          <button type="submit" className="btn btn-main">{goal ? 'Änderungen speichern' : 'Ziel anlegen'}</button>
        </div>
      </form>
    </dialog>
  )
}
