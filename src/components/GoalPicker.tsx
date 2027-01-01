import { useEffect, useRef } from 'react'
import { useStore } from '../store'
import { AREAS } from '../lib/areas'
import { goalsOf } from '../lib/progress'

export function GoalPicker({ onPick, onClose }: { onPick: (id: string) => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const data = useStore((s) => s.data)
  useEffect(() => ref.current?.showModal(), [])
  const groups = AREAS.map((a) => ({ ...a, goals: goalsOf(data, a.id) })).filter((a) => a.goals.length)
  return (
    <dialog ref={ref} className="dialog" onClose={onClose} aria-labelledby="ziel-wahl">
      <h2 id="ziel-wahl">Ziel verknüpfen</h2>
      <p className="muted">Der Absatz, Stichpunkt oder die Tabellenzeile erscheint dann auch in diesem Ziel. In einer Überschrift gilt das für den ganzen Abschnitt.</p>
      {!groups.length && <p>Es gibt noch keine Ziele.</p>}
      {groups.map((a) => (
        <div key={a.id} className="field" data-ton={a.ton}>{a.name}
          <div className="choice">{a.goals.map((g) => <button key={g.id} type="button" onClick={() => onPick(g.id)}>{g.title}</button>)}</div>
        </div>
      ))}
      <div className="actions"><button type="button" className="btn" onClick={onClose}>Abbrechen</button></div>
    </dialog>
  )
}
