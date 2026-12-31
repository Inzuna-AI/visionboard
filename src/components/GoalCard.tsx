import { useStore, useToday } from '../store'
import type { Goal } from '../types'
import { areaOf } from '../lib/areas'
import { openPanel } from '../lib/nav'
import { amount, day, pct, planAt, progressAt, statusOf, targetOf, valueAt } from '../lib/progress'
import { Bar, StatusChip } from './ui'

export function GoalCard({ goal, showArea }: { goal: Goal; showArea?: boolean }) {
  const data = useStore((s) => s.data)
  const today = useToday()
  const p = progressAt(data, goal, today)
  const key = `ziel.${goal.id}`
  const area = areaOf(goal.area)
  return (
    <button type="button" className="glas goal-card" data-ton={area.ton} data-flip={key} onClick={(e) => openPanel(key, e.currentTarget)}>
      <span className="goal-row">
        <span className="goal-card-title">{showArea && <small>{area.name}</small>}{goal.title}</span>
        <strong>{pct(p)}</strong>
      </span>
      <Bar value={p} plan={planAt(data, goal, today)} label={`Fortschritt ${goal.title}`} />
      <span className="goal-row">
        <small>
          {goal.kind === 'schritte'
            ? `${valueAt(data, goal, today)} von ${targetOf(data, goal)} Schritten`
            : `${amount(valueAt(data, goal, today), '')} von ${amount(goal.target, goal.unit)}`}
          {' · '}bis {day(goal.due).slice(0, 6)}
        </small>
        <StatusChip status={statusOf(data, goal, today)} />
      </span>
    </button>
  )
}
