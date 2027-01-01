import { useMemo, type CSSProperties } from 'react'
import { useStore, useToday } from '../store'
import type { AreaId } from '../types'
import { AREAS, areaOf } from '../lib/areas'
import { branch, edge, layout, type Box } from '../lib/layout'
import { openPanel } from '../lib/nav'
import { elapsed, goalsOf, meanProgress, pct, progressAt, YEAR } from '../lib/progress'
import { retrosOf } from '../lib/rich'
import { useSize } from '../lib/useSize'
import { AreaIcon, Bar, Icon, Ring } from './ui'

const pos = (b: Box): CSSProperties => ({ left: b.x, top: b.y, width: b.w, height: b.h })

export function MindMap() {
  const data = useStore((s) => s.data)
  const today = useToday()
  const [ref, size] = useSize<HTMLDivElement>()
  const groups = useMemo(
    () => Object.fromEntries(AREAS.map((a) => [a.id, goalsOf(data, a.id)])) as Record<AreaId, ReturnType<typeof goalsOf>>,
    [data],
  )
  const l = useMemo(() => {
    const counts = Object.fromEntries(AREAS.map((a) => [a.id, groups[a.id].length])) as Record<AreaId, number>
    return size.w ? layout(size.w, size.h, counts) : null
  }, [size.w, size.h, groups])
  const retros = retrosOf(data).length
  const total = meanProgress(data, goalsOf(data), today)

  return (
    <div className="map" ref={ref}>
      {l && (
        <div className="map-stage" data-wide={l.wide || undefined} style={{ height: l.height, fontSize: 15 * l.scale }}>
          <svg className="map-lines" width={size.w} height={l.height} aria-hidden="true">
            {l.areas.map((a, i) => (
              <g key={a.id} data-ton={areaOf(a.id).ton}>
                <path className="trunk" d={branch(l.wide || i === 0 ? l.center : l.areas[i - 1].sun, a.sun, !l.wide)} />
                {a.goals.map((g, k) => <path key={k} className="ray" d={branch(a.sun, edge(a.sun, g), false)} />)}
              </g>
            ))}
            <g data-ton="blau">
              <path className="trunk" d={branch(l.wide ? l.center : l.areas.at(-1)!.sun, l.retro, !l.wide)} />
            </g>
          </svg>

          <button type="button" className="node center" style={pos(l.center)} data-flip="stand" onClick={(e) => openPanel('stand', e.currentTarget)}>
            <Ring value={total} width={5} />
            <span className="center-year">{YEAR}</span>
            <span>{pct(total)} geschafft</span>
          </button>

          {l.areas.map((a) => {
            const area = areaOf(a.id)
            const goals = groups[a.id]
            const key = `bereich.${a.id}`
            const p = meanProgress(data, goals, today)
            const shown = a.more ? goals.slice(0, a.goals.length - 1) : goals
            return (
              <div key={a.id} data-ton={area.ton}>
                <button type="button" className="node sun" style={pos(a.sun)} data-flip={key} onClick={(e) => openPanel(key, e.currentTarget)}>
                  <Ring value={p} width={4.5} />
                  <AreaIcon id={a.id} size={28 * l.scale} />
                  <span className="sun-name">{area.name}</span>
                  <span className="sun-pct">{goals.length ? pct(p) : 'Noch leer'}</span>
                </button>
                {shown.map((g, i) => {
                  const gp = progressAt(data, g, today)
                  const gk = `ziel.${g.id}`
                  return (
                    <button key={g.id} type="button" className="node goal" style={pos(a.goals[i])} data-flip={gk} onClick={(e) => openPanel(gk, e.currentTarget)}>
                      <span className="goal-row">
                        <span className="goal-title">{g.title}</span>
                        <span className="goal-pct">{pct(gp)}</span>
                      </span>
                      <Bar value={gp} label={`Fortschritt ${g.title}`} thin />
                    </button>
                  )
                })}
                {a.more > 0 && (
                  <button type="button" className="node goal goal-more" style={pos(a.goals.at(-1)!)} onClick={(e) => openPanel(key, e.currentTarget)}>
                    +{a.more} weitere Ziele
                  </button>
                )}
              </div>
            )
          })}

          <div data-ton="blau">
            <button type="button" className="node sun" style={pos(l.retro)} data-flip="retro" onClick={(e) => openPanel('retro', e.currentTarget)}>
              <Ring value={retros / 12} width={4.5} />
              <Icon name="retro" size={28 * l.scale} />
              <span className="sun-name">Retrospektive</span>
              <span className="sun-pct">{retros} von 12</span>
            </button>
          </div>

          <button type="button" className="node year" style={pos(l.year)} data-flip="stand" onClick={(e) => openPanel('stand', e.currentTarget)}>
            <span className="goal-row">
              <span>Jahr {YEAR}</span>
              <span className="goal-pct">{pct(elapsed(today))} vorbei</span>
            </span>
            <Bar value={elapsed(today)} label="Vergangener Teil des Jahres" thin />
          </button>
        </div>
      )}
    </div>
  )
}
