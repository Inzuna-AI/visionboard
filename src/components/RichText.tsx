// Zeigt gespeicherten formatierten Text ohne Editor an. Nur bekannte Bausteine werden gezeichnet.
import { Fragment, type ReactNode } from 'react'
import type { RichNode } from '../types'
import type { Placed } from '../lib/rich'
import { GoalChip } from './GoalChip'

const MARKS: Record<string, 'strong' | 'em' | 's' | 'u'> = { bold: 'strong', italic: 'em', strike: 's', underline: 'u' }

export function RichText({ nodes, self, onToggle }: {
  nodes: Placed[]
  /** Ziel, auf dessen Seite der Text steht: dort kein Link auf sich selbst */
  self?: string
  onToggle: (path: number[]) => void
}) {
  const kids = (n: Placed) => n.content?.map((c, i) => <Fragment key={i}>{draw(c)}</Fragment>)
  const text = (n: RichNode): ReactNode =>
    (n.marks ?? []).reduce<ReactNode>((inner, m) => {
      const Tag = MARKS[m.type]
      return Tag ? <Tag>{inner}</Tag> : inner
    }, n.text)
  const draw = (n: Placed): ReactNode => {
    switch (n.type) {
      case 'text': return text(n)
      case 'hardBreak': return <br />
      case 'horizontalRule': return <hr />
      case 'paragraph': return <p>{kids(n)}</p>
      case 'heading': return <h4>{kids(n)}</h4>
      case 'blockquote': return <blockquote>{kids(n)}</blockquote>
      case 'bulletList': return <ul>{kids(n)}</ul>
      case 'orderedList': return <ol>{kids(n)}</ol>
      case 'listItem': return <li>{kids(n)}</li>
      case 'taskList': return <ul data-type="taskList">{kids(n)}</ul>
      case 'taskItem':
        return (
          <li data-checked={!!n.attrs?.checked}>
            <label><input type="checkbox" checked={!!n.attrs?.checked} onChange={() => onToggle(n.path)} aria-label="Erledigt" /></label>
            <div>{kids(n)}</div>
          </li>
        )
      case 'table': return <div className="tableWrapper"><table><tbody>{kids(n)}</tbody></table></div>
      case 'tableRow': return <tr>{kids(n)}</tr>
      case 'tableHeader': return <th>{kids(n)}</th>
      case 'tableCell': return <td>{kids(n)}</td>
      case 'ziel': return <GoalChip id={String(n.attrs?.id)} plain={n.attrs?.id === self} />
      default: return kids(n)
    }
  }
  return <div className="rich">{nodes.map((n, i) => <Fragment key={i}>{draw(n)}</Fragment>)}</div>
}
