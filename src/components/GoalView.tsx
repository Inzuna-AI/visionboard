import { useState, type FormEvent } from 'react'
import { fresh, put, remove, useStore, useToday } from '../store'
import type { Goal } from '../types'
import {
  amount, day, elapsed, entriesOf, num, pct, planAt, planSamples, progressAt, samples, statusOf, stepsOf, summary, valueAt, YEAR_START,
} from '../lib/progress'
import { closePanel } from '../lib/nav'
import { Books } from './Books'
import { LineChart } from './charts'
import { GoalRetros } from './Retro'
import { GoalForm, parseNum } from './GoalForm'
import { Bar, Icon, StatusChip } from './ui'

export function GoalView({ goal }: { goal: Goal }) {
  const data = useStore((s) => s.data)
  const today = useToday()
  const [edit, setEdit] = useState(false)
  const p = progressAt(data, goal, today)
  const plan = planAt(data, goal, today)
  const del = () => {
    if (!window.confirm(`Ziel „${goal.title}“ mit allen Einträgen löschen?`)) return
    remove('goals', goal)
    closePanel()
  }
  return (
    <>
      <section className="glas">
        <div className="big-row">
          <span className="big">{pct(p)}</span>
          <StatusChip status={statusOf(data, goal, today)} />
        </div>
        <Bar value={p} plan={plan} label="Fortschritt" />
        <p className="muted">
          {summary(data, goal, today)}
          {' · '}Plan für heute {pct(plan)} · bis {day(goal.due)}
        </p>
        {goal.note && <p>{goal.note}</p>}
      </section>
      {goal.kind === 'schritte' && <Steps goal={goal} today={today} />}
      {goal.kind === 'lesen' && <Books goal={goal} today={today} />}
      {(goal.kind === 'summe' || goal.kind === 'stand') && <Values goal={goal} today={today} />}
      <GoalRetros goal={goal} />
      <div className="actions actions-start">
        <button type="button" className="btn" onClick={() => setEdit(true)}><Icon name="stift" size={18} />Bearbeiten</button>
        <button type="button" className="btn" onClick={del}><Icon name="weg" size={18} />Löschen</button>
      </div>
      {edit && <GoalForm goal={goal} onClose={() => setEdit(false)} />}
    </>
  )
}

function Steps({ goal, today }: { goal: Goal; today: string }) {
  const steps = stepsOf(useStore((s) => s.data), goal.id)
  const [title, setTitle] = useState('')
  const add = (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    put('steps', { ...fresh(), goalId: goal.id, title: title.trim(), due: null, doneAt: null, sortOrder: (steps.at(-1)?.sortOrder ?? 0) + 1 })
    setTitle('')
  }
  return (
    <section className="glas">
      <h3>Schritte</h3>
      {!steps.length && <p className="muted">Noch keine Schritte. Füge unten den ersten hinzu.</p>}
      <ul className="rows">
        {steps.map((s) => (
          <li key={s.id}>
            <label className="check">
              <input type="checkbox" checked={!!s.doneAt} onChange={() => put('steps', { ...s, doneAt: s.doneAt ? null : today })} />
              <span className={s.doneAt ? 'done' : undefined}>{s.title}</span>
            </label>
            <small className={!s.doneAt && s.due && s.due < today ? 'late' : 'muted'}>
              {s.doneAt ? `erledigt ${day(s.doneAt)}` : s.due ? `${s.due < today ? 'fällig war' : 'bis'} ${day(s.due)}` : ''}
            </small>
            <button type="button" className="rund rund-klein" aria-label={`${s.title} löschen`} onClick={() => remove('steps', s)}><Icon name="weg" size={17} /></button>
          </li>
        ))}
      </ul>
      <form className="inline" onSubmit={add}>
        <input aria-label="Neuer Schritt" placeholder="Neuer Schritt" value={title} onChange={(e) => setTitle(e.target.value)} />
        <button className="btn btn-main" type="submit">Hinzufügen</button>
      </form>
    </section>
  )
}

function Values({ goal, today }: { goal: Goal; today: string }) {
  const data = useStore((s) => s.data)
  const entries = entriesOf(data, goal.id)
  const [value, setValue] = useState('')
  const [date, setDate] = useState(today)
  const [error, setError] = useState('')
  const from = goal.kind === 'stand' ? goal.start : 0
  const add = (e: FormEvent) => {
    e.preventDefault()
    const v = parseNum(value)
    if (Number.isNaN(v)) return setError('Bitte gib eine Zahl ein.')
    put('entries', { ...fresh(), goalId: goal.id, value: v, date: date || today, note: '' })
    setValue('')
    setError('')
  }
  const short = (n: number) => (Math.abs(n) >= 10000 ? `${num(n / 1000)}k` : num(n))
  return (
    <>
      <section className="glas">
        <h3>{goal.kind === 'stand' ? 'Neuen Stand eintragen' : 'Fortschritt eintragen'}</h3>
        <form className="inline" onSubmit={add}>
          <input aria-label={`Wert in ${goal.unit || 'Zahl'}`} inputMode="decimal" placeholder={goal.unit || 'Wert'} value={value} onChange={(e) => setValue(e.target.value)} />
          <input aria-label="Datum" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          <button className="btn btn-main" type="submit">Eintragen</button>
        </form>
        {error && <p className="error" role="alert">{error}</p>}
      </section>
      <section className="glas">
        <h3>Verlauf{goal.unit && ` in ${goal.unit}`}</h3>
        <LineChart
          label={`Verlauf ${goal.title}`}
          format={short}
          min={from}
          points={samples(today).map((d) => ({ date: d, value: valueAt(data, goal, d) }))}
          plan={planSamples(today).map((d) => ({ date: d, value: from + elapsed(d, YEAR_START, goal.due) * (goal.target - from) }))}
        />
        {entries.length > 0 && (
          <details>
            <summary>Alle Einträge ({entries.length})</summary>
            <ul className="rows">
              {[...entries].reverse().map((e) => (
                <li key={e.id}>
                  <span className="grow">{day(e.date)}</span>
                  <strong>{amount(e.value, goal.unit)}</strong>
                  <button type="button" className="rund rund-klein" aria-label={`Eintrag vom ${day(e.date)} löschen`} onClick={() => remove('entries', e)}><Icon name="weg" size={17} /></button>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>
    </>
  )
}
