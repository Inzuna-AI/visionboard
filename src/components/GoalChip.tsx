import { useStore } from '../store'
import { areaOf } from '../lib/areas'
import { openPanel } from '../lib/nav'

/** Verweis auf ein Ziel im Text; ein Klick öffnet das Ziel */
export function GoalChip({ id, plain }: { id: string; plain?: boolean }) {
  const goal = useStore((s) => s.data.goals.find((g) => g.id === id))
  if (!goal || goal.deleted) return <span className="chip chip-leer">Gelöschtes Ziel</span>
  const ton = areaOf(goal.area).ton
  if (plain) return <span className="chip" data-ton={ton}>{goal.title}</span>
  return (
    <button type="button" className="chip" data-ton={ton} title={`${areaOf(goal.area).name}: ${goal.title}`} onClick={(e) => openPanel(`ziel.${id}`, e.currentTarget)}>
      {goal.title}
    </button>
  )
}
