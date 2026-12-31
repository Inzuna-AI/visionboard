import { useState } from 'react'
import { put, useStore, useToday } from '../store'
import type { AreaId } from '../types'
import { goalsOf, meanPlan, meanProgress, pct, statusOf } from '../lib/progress'
import { GoalCard } from './GoalCard'
import { GoalForm } from './GoalForm'
import { AreaIcon, Icon, Ring } from './ui'

export function AreaView({ id }: { id: AreaId }) {
  const data = useStore((s) => s.data)
  const today = useToday()
  const [adding, setAdding] = useState(false)
  const goals = goalsOf(data, id)
  const area = data.areas.find((a) => a.id === id && !a.deleted)
  const [motto, setMotto] = useState<string | null>(null)
  const saveMotto = () => {
    if (motto !== null && motto.trim() !== (area?.motto ?? '')) put('areas', { id, updatedAt: '', deleted: false, motto: motto.trim() })
    setMotto(null)
  }
  const done = goals.filter((g) => statusOf(data, g, today) === 'erreicht').length
  return (
    <>
      <section className="glas area-head">
        <div className="area-ring">
          <Ring value={meanProgress(data, goals, today)} width={7} />
          <AreaIcon id={id} size={34} />
        </div>
        <div className="grow">
          <label className="motto">Leitgedanke
            <textarea rows={1} value={motto ?? area?.motto ?? ''} placeholder="Was ist hier 2027 wichtig?" onChange={(e) => setMotto(e.target.value)} onBlur={saveMotto} onKeyDown={(e) => {
              if (e.key !== 'Enter') return
              e.preventDefault()
              e.currentTarget.blur()
            }} />
          </label>
          <p className="muted">
            {goals.length
              ? `${pct(meanProgress(data, goals, today))} geschafft · Plan für heute ${pct(meanPlan(data, goals, today))} · ${done} von ${goals.length} Zielen erreicht`
              : 'Hier gibt es noch keine Ziele.'}
          </p>
        </div>
      </section>
      <div className="cards">
        {goals.map((g) => <GoalCard key={g.id} goal={g} />)}
        <button type="button" className="glas goal-card goal-add" onClick={() => setAdding(true)}><Icon name="plus" />Ziel hinzufügen</button>
      </div>
      {adding && <GoalForm area={id} onClose={() => setAdding(false)} />}
    </>
  )
}
