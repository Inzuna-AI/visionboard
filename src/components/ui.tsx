import type { CSSProperties, ReactNode } from 'react'
import type { AreaId } from '../types'
import { STATUS, type Status } from '../lib/progress'

const PATHS: Record<string, ReactNode> = {
  familie: <><path d="M3.5 11.5 12 4.5l8.5 7" /><path d="M5.5 10v9.5h13V10" /><path d="M12 16.6c-2-1.3-3-2.3-3-3.5a1.6 1.6 0 0 1 3-.8 1.6 1.6 0 0 1 3 .8c0 1.2-1 2.2-3 3.5Z" /></>,
  aktien: <><path d="M4 4v16h16" /><path d="m7.5 14.5 3.5-4 3 2.5 5-6" /><path d="M15.5 7H19v3.5" /></>,
  immobilien: <><path d="M5 20V5.5L13 4v16" /><path d="M13 9.5h6V20" /><path d="M3 20h18M8 8.5h2M8 12h2M8 15.5h2M16 13h.01M16 16.5h.01" /></>,
  retro: <><path d="M4 5.5h11v8H9l-3 2.8v-2.8H4z" /><path d="M18 9h2.5v8H19v2.5L16 17h-4.5" /></>,
  board: <><circle cx="12" cy="12" r="3" /><circle cx="5" cy="5.5" r="2" /><circle cx="19" cy="5.5" r="2" /><circle cx="5" cy="18.5" r="2" /><circle cx="19" cy="18.5" r="2" /><path d="m6.5 7 3.2 3M17.5 7l-3.2 3M6.5 17l3.2-3M17.5 17l-3.2-3" /></>,
  dashboard: <><path d="M4 20V11M10 20V4M16 20v-7M21 20H3" /></>,
  einstellungen: <><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></>,
  zurueck: <path d="M15 5l-7 7 7 7" />,
  plus: <path d="M12 5v14M5 12h14" />,
  stift: <path d="M4 20h4L19 9l-4-4L4 16v4Z" />,
  weg: <path d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13" />,
}

export function Icon({ name, size = 24 }: { name: string; size?: number }) {
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      {PATHS[name]}
    </svg>
  )
}

/** Bereichssymbol; persönliche Bereiche zeigen den Anfangsbuchstaben */
export function AreaIcon({ id, size = 28 }: { id: AreaId; size?: number }) {
  if (id === 'lena' || id === 'christoph') {
    return <span className="initial" style={{ fontSize: size * 0.95 }} aria-hidden="true">{id[0].toUpperCase()}</span>
  }
  return <Icon name={id} size={size} />
}

/** Fortschrittsbalken; die Markierung zeigt, wo man laut Plan heute stehen sollte */
export function Bar({ value, plan, label, thin }: { value: number; plan?: number; label: string; thin?: boolean }) {
  const v = Math.round(value * 100)
  return (
    <span className={`bar${thin ? ' bar-thin' : ''}`} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={v}>
      <span className="bar-fill" data-leer={v <= 0 || undefined} style={{ width: `${v}%` }} />
      {plan !== undefined && <span className="bar-plan" style={{ left: `${Math.min(99.5, plan * 100)}%` }} />}
    </span>
  )
}

/** Fortschrittsring, füllt die Elternfläche */
export function Ring({ value, width = 5 }: { value: number; width?: number }) {
  const r = 50 - width / 2
  const len = 2 * Math.PI * r
  return (
    <svg className="ring" viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r={r} strokeWidth={width} className="ring-track" />
      {value > 0 && (
        <circle cx="50" cy="50" r={r} strokeWidth={width} className="ring-value" strokeDasharray={`${len * value} ${len}`} transform="rotate(-90 50 50)" />
      )}
    </svg>
  )
}

export function StatusChip({ status }: { status: Status }) {
  const s = STATUS[status]
  return (
    <span className={`status status-${status}`}>
      <span className="status-icon" aria-hidden="true">{s.icon}</span>
      {s.label}
    </span>
  )
}

export function Choice({ label, options, value, onChange }: {
  label: string
  options: ReadonlyArray<{ key: string; label: string; color?: string }>
  value: string
  onChange: (key: string) => void
}) {
  return (
    <div className="choice" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.key} type="button" aria-pressed={o.key === value} onClick={() => onChange(o.key)}>
          {o.color && <span className="dot" style={{ background: o.color } as CSSProperties} />}
          {o.label}
        </button>
      ))}
    </div>
  )
}
