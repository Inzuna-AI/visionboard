// Formatierter Text der Retrospektiven: Was gehört zu welchem Ziel, was ist noch offen?
// Arbeitet nur auf den gespeicherten Daten, der Editor wird dafür nicht gebraucht.
import type { DataFile, Retro, RichNode } from '../types'
import { live } from './progress'

/** Knoten mit seinem Weg im Dokument, damit sich ein Haken auch außerhalb des Editors setzen lässt */
export interface Placed extends RichNode {
  path: number[]
  content?: Placed[]
}

const place = (n: RichNode, path: number[] = []): Placed => ({
  ...n,
  path,
  content: n.content?.map((c, i) => place(c, [...path, i])),
})

const LISTS = ['bulletList', 'orderedList', 'taskList']

export function mentions(n: RichNode, goalId: string): boolean {
  return (n.type === 'ziel' && n.attrs?.id === goalId) || !!n.content?.some((c) => mentions(c, goalId))
}

export const plain = (n: RichNode): string =>
  n.text ?? (n.content ?? []).map(plain).join(['doc', 'tableRow', ...LISTS].includes(n.type) ? ' ' : '')

/** Steht etwas drin? Auch eine reine Verknüpfung zählt. */
export const filled = (n: RichNode): boolean => n.type === 'ziel' || !!n.text?.trim() || !!n.content?.some(filled)

export const linkedGoals = (n: RichNode): string[] => [
  ...new Set([...(n.type === 'ziel' ? [String(n.attrs?.id)] : []), ...(n.content ?? []).flatMap(linkedGoals)]),
]

/** Nur die Listenpunkte, die zum Ziel gehören; Unterpunkte kommen mit ihrem Punkt mit */
function pickList(list: Placed, goalId: string): Placed[] {
  return (list.content ?? []).flatMap((item) => {
    const own = item.content?.some((c) => !LISTS.includes(c.type) && mentions(c, goalId))
    if (own) return [{ ...list, content: [item] }]
    return (item.content ?? []).filter((c) => LISTS.includes(c.type)).flatMap((c) => pickList(c, goalId))
  })
}

/**
 * Teile des Textes, die zu einem Ziel gehören: der Absatz, der Listenpunkt oder die Tabellenzeile mit der
 * Verknüpfung. Steht sie in einer Überschrift, gehört der ganze Abschnitt bis zur nächsten gleichrangigen dazu.
 */
export function partsFor(doc: RichNode, goalId: string): Placed[] {
  const blocks = place(doc).content ?? []
  const out: Placed[] = []
  let section = 0
  for (const b of blocks) {
    if (b.type === 'heading') {
      const level = Number(b.attrs?.level ?? 1)
      if (section && level <= section) section = 0
      if (!section && mentions(b, goalId)) section = level
    }
    if (section) out.push(b)
    else if (!mentions(b, goalId)) continue
    else if (LISTS.includes(b.type)) out.push(...pickList(b, goalId))
    else if (b.type === 'table') {
      const [head, ...rows] = b.content ?? []
      const isHead = head.content?.every((c) => c.type === 'tableHeader')
      out.push(isHead && mentions(head, goalId) ? b : { ...b, content: [...(isHead ? [head] : mentions(head, goalId) ? [head] : []), ...rows.filter((r) => mentions(r, goalId))] })
    } else out.push(b)
  }
  return out
}

/** Noch nicht abgehakte Punkte, jeder als eigene kleine Liste */
export function openTasks(doc: RichNode): Placed[] {
  const walk = (n: Placed): Placed[] => {
    if (n.type !== 'taskList') return (n.content ?? []).flatMap(walk)
    return (n.content ?? []).flatMap((item) => {
      const nested = (item.content ?? []).filter((c) => LISTS.includes(c.type))
      const own = { ...item, content: item.content?.filter((c) => !LISTS.includes(c.type)) }
      return [...(!item.attrs?.checked && filled(own) ? [{ ...n, content: [own] }] : []), ...nested.flatMap(walk)]
    })
  }
  return walk(place(doc))
}

/** Haken an einer Stelle umschalten */
export function toggleAt(n: RichNode, path: number[]): RichNode {
  if (!path.length) return { ...n, attrs: { ...n.attrs, checked: !n.attrs?.checked } }
  const [i, ...rest] = path
  return { ...n, content: n.content?.map((c, k) => (k === i ? toggleAt(c, rest) : c)) }
}

/** Retrospektiven mit Inhalt, neueste zuerst */
export const retrosOf = (d: DataFile): Retro[] =>
  live(d.retros)
    .filter((r) => filled(r.doc))
    .sort((a, b) => b.id.localeCompare(a.id))

const NAMES = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember']
export const monthName = (id: string) => NAMES[Number(id.slice(5)) - 1]
export const isMonth = (id: string) => /^2027-(0[1-9]|1[0-2])$/.test(id)
export const monthIds = NAMES.map((_, i) => `2027-${String(i + 1).padStart(2, '0')}`)
/** Letzter Tag des Monats und letzter Tag davor */
export const monthRange = (id: string) => {
  const m = Number(id.slice(5))
  const iso = (t: number) => new Date(t).toISOString().slice(0, 10)
  return { before: iso(Date.UTC(2027, m - 1, 0)), end: iso(Date.UTC(2027, m, 0)) }
}
