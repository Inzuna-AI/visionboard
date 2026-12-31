import { useState, type FormEvent } from 'react'
import { fresh, put, remove, useStore, useToday } from '../store'
import type { Book, Goal } from '../types'
import { booksOf, elapsed, entriesOf, num, pageAt, pct, planSamples, samples, valueAt, YEAR_START } from '../lib/progress'
import { LineChart } from './charts'
import { parseNum } from './GoalForm'
import { Bar, Icon } from './ui'

const wholePages = (s: string) => {
  const n = parseNum(s)
  return Number.isInteger(n) ? n : NaN
}

export function Books({ goal, today }: { goal: Goal; today: string }) {
  const data = useStore((s) => s.data)
  const books = booksOf(data, goal.id)
  const isDone = (b: Book) => pageAt(data, b, today) >= b.pages
  const open = books.filter((b) => !isDone(b))
  const done = books.filter(isDone)
  return (
    <>
      <section className="glas">
        <h3>Meine Bücher</h3>
        {!books.length && <p className="muted">Noch kein Buch. Trage unten Titel und Seitenzahl ein.</p>}
        {open.length > 0 && <ul>{open.map((b) => <BookRow key={b.id} book={b} />)}</ul>}
        <BookForm goalId={goal.id} sortOrder={(books.at(-1)?.sortOrder ?? 0) + 1} />
      </section>
      {done.length > 0 && (
        <section className="glas">
          <h3>Fertig gelesen ({done.length})</h3>
          <ul>{done.map((b) => <BookRow key={b.id} book={b} />)}</ul>
        </section>
      )}
      <section className="glas">
        <h3>Gelesene Bücher im Jahresverlauf</h3>
        <LineChart
          label="Gelesene Bücher im Jahresverlauf"
          format={num}
          points={samples(today).map((d) => ({ date: d, value: valueAt(data, goal, d) }))}
          plan={planSamples(today).map((d) => ({ date: d, value: elapsed(d, YEAR_START, goal.due) * goal.target }))}
        />
      </section>
    </>
  )
}

function BookRow({ book }: { book: Book }) {
  const data = useStore((s) => s.data)
  const today = useToday()
  const [page, setPage] = useState('')
  const [error, setError] = useState('')
  const [edit, setEdit] = useState(false)
  const now = pageAt(data, book, today)
  const entries = entriesOf(data, book.goalId).filter((e) => e.bookId === book.id)

  const save = (value: number) => {
    // Mehrere Eingaben am selben Tag ergeben einen Eintrag
    const same = entries.find((e) => e.date === today)
    put('entries', same ? { ...same, value } : { ...fresh(), goalId: book.goalId, bookId: book.id, date: today, value, note: '' })
    setPage('')
    setError('')
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const n = wholePages(page)
    if (!(n >= 0 && n <= book.pages)) return setError(`Bitte gib eine Seite von 0 bis ${num(book.pages)} ein.`)
    save(n)
  }
  const del = () => {
    if (!window.confirm(`Buch „${book.title}“ mit Lesefortschritt löschen?`)) return
    entries.forEach((e) => remove('entries', e))
    remove('books', book)
  }
  if (edit) return <li className="book"><BookForm goalId={book.goalId} book={book} sortOrder={book.sortOrder} onClose={() => setEdit(false)} /></li>
  return (
    <li className="book">
      <div className="goal-row">
        <span className="book-title">{book.title}</span>
        <strong>{pct(now / book.pages)}</strong>
      </div>
      <Bar value={now / book.pages} label={`Lesefortschritt ${book.title}`} />
      <div className="big-row">
        <span className="muted">Seite {num(now)} von {num(book.pages)}{now < book.pages && ` · noch ${num(book.pages - now)}`}</span>
        <span className="inline">
          <button type="button" className="rund rund-klein" aria-label={`${book.title} bearbeiten`} onClick={() => setEdit(true)}><Icon name="stift" size={17} /></button>
          <button type="button" className="rund rund-klein" aria-label={`${book.title} löschen`} onClick={del}><Icon name="weg" size={17} /></button>
        </span>
      </div>
      {now < book.pages ? (
        <form className="inline" onSubmit={submit} noValidate>
          <label>Ich bin auf Seite<input inputMode="numeric" value={page} placeholder={num(now)} onChange={(e) => setPage(e.target.value)} /></label>
          <button type="submit" className="btn btn-main">Speichern</button>
          <button type="button" className="btn" onClick={() => save(book.pages)}>Fertig gelesen</button>
        </form>
      ) : (
        <form className="inline" onSubmit={submit} noValidate>
          <label>Doch noch nicht fertig? Seite<input inputMode="numeric" value={page} onChange={(e) => setPage(e.target.value)} /></label>
          <button type="submit" className="btn">Korrigieren</button>
        </form>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </li>
  )
}

/** Neues Buch anlegen oder Titel und Seitenzahl ändern */
function BookForm({ goalId, book, sortOrder, onClose }: { goalId: string; book?: Book; sortOrder: number; onClose?: () => void }) {
  const [title, setTitle] = useState(book?.title ?? '')
  const [pages, setPages] = useState(book ? String(book.pages) : '')
  const [error, setError] = useState('')
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const n = wholePages(pages)
    if (!title.trim()) return setError('Bitte gib den Buchtitel ein.')
    if (!(n > 0)) return setError('Bitte gib die Seitenzahl als ganze Zahl über 0 ein.')
    put('books', { ...(book ?? fresh()), goalId, title: title.trim(), pages: n, sortOrder })
    setError('')
    if (onClose) return onClose()
    setTitle('')
    setPages('')
  }
  return (
    <form onSubmit={submit} noValidate>
      <div className="fields">
        <label>{book ? 'Buchtitel' : 'Neues Buch'}<input value={title} placeholder="Titel" onChange={(e) => setTitle(e.target.value)} /></label>
        <label>Seiten insgesamt<input inputMode="numeric" value={pages} placeholder="z. B. 320" onChange={(e) => setPages(e.target.value)} /></label>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="actions actions-start">
        <button type="submit" className="btn btn-main">{book ? 'Änderungen speichern' : 'Buch hinzufügen'}</button>
        {onClose && <button type="button" className="btn" onClick={onClose}>Abbrechen</button>}
      </div>
    </form>
  )
}
