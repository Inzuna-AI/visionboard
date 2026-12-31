import { useState } from 'react'
import { useStore, useToday } from '../store'
import type { AreaId } from '../types'
import { AREAS, areaOf } from '../lib/areas'
import { openPanel } from '../lib/nav'
import {
  activity, day, elapsed, goalsOf, meanPlan, meanProgress, pct, planSamples, samples, statusOf, stepsOf,
} from '../lib/progress'
import { LineChart, MonthColumns } from './charts'
import { GoalCard } from './GoalCard'
import { Bar, Choice } from './ui'

export function Dashboard() {
  const data = useStore((s) => s.data)
  const today = useToday()
  const [filter, setFilter] = useState<AreaId | 'alle'>('alle')
  const goals = goalsOf(data, filter === 'alle' ? undefined : filter)
  const areas = AREAS.filter((a) => filter === 'alle' || a.id === filter)
  const p = meanProgress(data, goals, today)
  const plan = meanPlan(data, goals, today)
  const status = goals.map((g) => statusOf(data, g, today))
  const steps = goals.flatMap((g) => stepsOf(data, g.id).map((s) => ({ ...s, goal: g })))
  const next = steps
    .filter((s) => !s.doneAt)
    .sort((a, b) => (a.due ?? a.goal.due).localeCompare(b.due ?? b.goal.due))
    .slice(0, 6)
  const points = samples(today).map((d) => ({ date: d, value: meanProgress(data, goals, d) }))
  const planPoints = planSamples(today).map((d) => ({ date: d, value: meanPlan(data, goals, d) }))
  const act = activity(data, goals)
  const behind = status.filter((s) => s === 'zurueck' || s === 'knapp').length

  return (
    <div className="dash">
      <Choice label="Bereich wählen" options={[{ key: 'alle', label: 'Alle' }, ...AREAS.map((a) => ({ key: a.id, label: a.name }))]} value={filter} onChange={(k) => setFilter(k as AreaId | 'alle')} />
      {!goals.length ? (
        <section className="glas"><h3>Noch keine Ziele</h3><p className="muted">Lege auf dem Visionboard in einem Bereich das erste Ziel an, dann erscheint hier der Fortschritt.</p></section>
      ) : (
        <>
          <div className="tiles">
            <section className="glas tile tile-main">
              <h3>Gesamtfortschritt</h3>
              <span className="big">{pct(p)}</span>
              <Bar value={p} plan={plan} label="Gesamtfortschritt" />
              <small>Plan für heute {pct(plan)}</small>
            </section>
            <section className="glas tile"><h3>Ziele erreicht</h3><span className="big">{status.filter((s) => s === 'erreicht').length}</span><small>von {goals.length} Zielen</small></section>
            <section className="glas tile"><h3>Hinter dem Plan</h3><span className="big">{behind}</span><small>{behind ? 'brauchen Aufmerksamkeit' : 'alles im grünen Bereich'}</small></section>
            <section className="glas tile"><h3>Jahr vorbei</h3><span className="big">{pct(elapsed(today))}</span><small>Stand {day(today)}</small></section>
          </div>
          <div className="grid2">
            <section className="glas">
              <h3>Fortschritt im Jahresverlauf</h3>
              <LineChart label="Fortschritt im Jahresverlauf" points={points} plan={planPoints} format={pct} max={1} />
              <details>
                <summary>Als Tabelle</summary>
                <table>
                  <thead><tr><th>Datum</th><th>Tatsächlich</th><th>Plan</th></tr></thead>
                  <tbody>{points.map((x) => <tr key={x.date}><td>{day(x.date)}</td><td>{pct(x.value)}</td><td>{pct(meanPlan(data, goals, x.date))}</td></tr>)}</tbody>
                </table>
              </details>
            </section>
            <section className="glas">
              <h3>Fortschritt je Bereich</h3>
              <p className="muted plan-hint"><span className="bar-plan bar-plan-key" />Hier sollten wir laut Plan heute stehen</p>
              <ul className="area-bars">
                {areas.map((a) => {
                  const list = goalsOf(data, a.id)
                  const key = `bereich.${a.id}`
                  return (
                    <li key={a.id} data-ton={a.ton}>
                      <button type="button" data-flip={key} onClick={(e) => openPanel(key, e.currentTarget)}>
                        <span className="goal-row"><span>{a.name}</span><strong>{pct(meanProgress(data, list, today))}</strong></span>
                        <Bar value={meanProgress(data, list, today)} plan={meanPlan(data, list, today)} label={a.name} />
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
            <section className="glas">
              <h3>So aktiv waren wir</h3>
              <p className="muted">Einträge und erledigte Schritte je Monat</p>
              <MonthColumns values={act} label="Aktivität je Monat" unit="Einträge" />
            </section>
            <section className="glas">
              <h3>Als Nächstes dran</h3>
              {!next.length && <p className="muted">Keine offenen Schritte.</p>}
              <ul className="rows">
                {next.map((s) => {
                  const due = s.due ?? s.goal.due
                  return (
                    <li key={s.id} data-ton={areaOf(s.goal.area).ton}>
                      <button type="button" className="row-btn" onClick={(e) => openPanel(`ziel.${s.goalId}`, e.currentTarget)}>
                        <span className="dot dot-ton" />
                        <span className="grow">{s.title}<small>{areaOf(s.goal.area).name} · {s.goal.title}</small></span>
                        <small className={due < today ? 'late' : 'muted'}>{due < today ? 'überfällig seit' : 'bis'} {day(due).slice(0, 6)}</small>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
          </div>
          <h3 className="section-title">Alle Ziele</h3>
          <div className="cards">{goals.map((g) => <GoalCard key={g.id} goal={g} showArea />)}</div>
        </>
      )}
    </div>
  )
}
