import { useEffect, useState } from 'react'
import { put, useStore, useToday } from '../store'
import type { Goal, Retro as RetroRecord } from '../types'
import { AREAS } from '../lib/areas'
import { openPanel } from '../lib/nav'
import { activity, goalsOf, meanProgress, pct } from '../lib/progress'
import { filled, linkedGoals, monthIds, monthName, monthRange, openTasks, partsFor, plain, retrosOf, toggleAt } from '../lib/rich'
import { Bar } from './ui'
import { RichText } from './RichText'

const loadEditor = () => import('./RetroEditor')
type EditorType = Awaited<ReturnType<typeof loadEditor>>['default']

/** Editor bei Bedarf laden. Bewusst ohne Suspense: Das Ein- und Ausblenden dort würde den Editor zerstören. */
function useEditorModule(): EditorType | 'fehler' | null {
  const [module, setModule] = useState<EditorType | 'fehler' | null>(null)
  useEffect(() => {
    loadEditor().then((m) => setModule(() => m.default), () => setModule('fehler'))
  }, [])
  return module
}

const toggle = (r: RetroRecord) => (path: number[]) => put('retros', { ...r, doc: toggleAt(r.doc, path) })

/** Alle zwölf Monate */
export function RetroOverview() {
  const data = useStore((s) => s.data)
  const today = useToday()
  const retros = retrosOf(data)
  useEffect(() => { loadEditor().catch(() => {}) }, [])
  return (
    <>
      <p className="muted">Einmal im Monat setzen wir uns zusammen und halten fest, wie es lief.</p>
      <div className="cards">
        {monthIds.map((id) => {
          const r = retros.find((x) => x.id === id)
          const links = r ? linkedGoals(r.doc).length : 0
          const key = `monat.${id}`
          return (
            <button key={id} type="button" className="glas goal-card monat" data-flip={key} data-jetzt={today.startsWith(id) || undefined} data-leer={!r || undefined} onClick={(e) => openPanel(key, e.currentTarget)}>
              <span className="goal-row"><span className="goal-card-title">{monthName(id)}</span>{today.startsWith(id) && <small>dieser Monat</small>}</span>
              <span className="monat-text">{r ? plain(r.doc).replace(/\s+/g, ' ').trim() : id.slice(0, 7) > today.slice(0, 7) ? 'Kommt noch' : 'Noch nichts notiert'}</span>
              {links > 0 && <small>{links} {links === 1 ? 'Ziel' : 'Ziele'} verknüpft</small>}
            </button>
          )
        })}
      </div>
    </>
  )
}

export function RetroMonth({ id }: { id: string }) {
  const data = useStore((s) => s.data)
  const today = useToday()
  const Editor = useEditorModule()
  const own = data.retros.find((r) => r.id === id && !r.deleted)
  const previous = retrosOf(data).find((r) => r.id < id)
  const open = previous ? openTasks(previous.doc) : []
  const { before, end } = monthRange(id)
  const until = end < today ? end : today
  const began = before < today
  const areas = AREAS.map((a) => ({ ...a, goals: goalsOf(data, a.id) })).filter((a) => a.goals.length)
  return (
    <>
      {began && areas.length > 0 && (
        <section className="glas">
          <h3>Zahlen im {monthName(id)}</h3>
          <ul className="monat-zahlen">
            {areas.map((a) => {
              const [from, to] = [meanProgress(data, a.goals, before), meanProgress(data, a.goals, until)]
              return (
                <li key={a.id} data-ton={a.ton}>
                  <span className="goal-row"><span>{a.name}</span><small>{pct(from)} → <strong>{pct(to)}</strong></small></span>
                  <Bar value={to} label={`${a.name} Ende ${monthName(id)}`} thin />
                </li>
              )
            })}
          </ul>
          <p className="muted">{activity(data, goalsOf(data))[Number(id.slice(5)) - 1]} Einträge und erledigte Schritte in diesem Monat</p>
        </section>
      )}
      {previous && open.length > 0 && (
        <section className="glas">
          <h3>Noch offen aus dem {monthName(previous.id)}</h3>
          <RichText nodes={open} onToggle={toggle(previous)} />
        </section>
      )}
      <section className="glas">
        <h3>Unsere Retrospektive</h3>
        {!Editor ? <p className="muted">Editor wird geladen …</p> : Editor === 'fehler' ? <p className="error">Der Editor konnte nicht geladen werden. Bitte lade die App neu.</p> : (
          <Editor doc={own?.doc ?? null} label={`Retrospektive ${monthName(id)}`} onSave={(doc) => (own || filled(doc)) && put('retros', { id, updatedAt: '', deleted: false, doc })} />
        )}
      </section>
    </>
  )
}

/** Im Ziel: alle Vermerke aus den Retrospektiven, die mit ihm verknüpft sind */
export function GoalRetros({ goal }: { goal: Goal }) {
  const data = useStore((s) => s.data)
  const found = retrosOf(data)
    .map((r) => ({ r, parts: partsFor(r.doc, goal.id) }))
    .filter((x) => x.parts.length)
  if (!found.length) return null
  return (
    <section className="glas">
      <h3>Aus unseren Retrospektiven</h3>
      {found.map(({ r, parts }) => (
        <div key={r.id} className="vermerk">
          <button type="button" className="link" onClick={(e) => openPanel(`monat.${r.id}`, e.currentTarget)}>{monthName(r.id)} {r.id.slice(0, 4)}</button>
          <RichText nodes={parts} self={goal.id} onToggle={toggle(r)} />
        </div>
      ))}
    </section>
  )
}
