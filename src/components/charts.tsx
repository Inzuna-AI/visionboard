import { useState, type KeyboardEvent, type PointerEvent } from 'react'
import { elapsed, MONTHS } from '../lib/progress'
import { useSize } from '../lib/useSize'

const M = { top: 22, right: 14, bottom: 26, left: 46 }

export interface LinePoint {
  date: string
  value: number
}

/** Runde Achsenschritte */
function ticks(min: number, max: number): number[] {
  const raw = (max - min || 1) / 4
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((k) => k >= raw) ?? raw
  const out: number[] = []
  for (let v = Math.floor(min / step) * step; v < max + step * 0.999; v += step) out.push(Number(v.toFixed(6)))
  return out
}

/** Verlauf über das Jahr: Ist als Linie, Plan gestrichelt */
export function LineChart({ points, plan, format, label, min = 0, max, planLabel = 'Plan' }: {
  points: LinePoint[]
  plan: LinePoint[]
  format: (n: number) => string
  label: string
  min?: number
  max?: number
  planLabel?: string
}) {
  const [ref, { w }] = useSize<HTMLDivElement>()
  const [active, setActive] = useState<number | null>(null)
  const H = 240
  const all = [...points, ...plan].map((p) => p.value)
  const grid = ticks(Math.min(min, ...all), max ?? Math.max(...all, min + 1))
  const [lo, hi] = [grid[0], grid.at(-1)!]
  const x = (d: string) => M.left + elapsed(d) * (w - M.left - M.right)
  const y = (v: number) => H - M.bottom - ((v - lo) / (hi - lo)) * (H - M.top - M.bottom)
  const path = (list: LinePoint[]) => list.map((p, i) => `${i ? 'L' : 'M'}${x(p.date).toFixed(1)} ${y(p.value).toFixed(1)}`).join('')
  const planAt = (d: string) => plan.reduce((a, p) => (p.date <= d ? p : a), plan[0])
  const last = points.at(-1)
  const hit = active === null ? null : points[active]

  const move = (e: PointerEvent<SVGSVGElement>) => {
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left
    let best = 0
    points.forEach((p, i) => { if (Math.abs(x(p.date) - px) < Math.abs(x(points[best].date) - px)) best = i })
    setActive(points.length ? best : null)
  }
  const keys = (e: KeyboardEvent) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!d || !points.length) return
    e.preventDefault()
    setActive((a) => Math.min(points.length - 1, Math.max(0, (a ?? points.length - 1) + d)))
  }

  return (
    <div className="chart" ref={ref}>
      <ul className="legend">
        <li><span className="key-line" />Tatsächlich</li>
        <li><span className="key-line key-plan" />{planLabel}</li>
      </ul>
      {w > 0 && (
        <svg width={w} height={H} role="img" aria-label={label} tabIndex={0} onPointerMove={move} onPointerDown={move} onPointerLeave={() => setActive(null)} onKeyDown={keys} onBlur={() => setActive(null)}>
          {grid.map((v) => (
            <g key={v}>
              <line className="grid" x1={M.left} x2={w - M.right} y1={y(v)} y2={y(v)} />
              <text className="tick" x={M.left - 8} y={y(v) + 4} textAnchor="end">{format(v)}</text>
            </g>
          ))}
          {MONTHS.map((m, i) => (w > 480 || i % 3 === 0) && (
            <text key={m} className="tick" x={x(`2027-${String(i + 1).padStart(2, '0')}-01`)} y={H - 6}>{m}</text>
          ))}
          <path className="line line-plan" d={path(plan)} />
          {points.length > 1 && <path className="area" d={`${path(points)}L${x(last!.date)} ${y(lo)}L${x(points[0].date)} ${y(lo)}Z`} />}
          <path className="line" d={path(points)} />
          {last && !hit && (
            <>
              <circle className="point" cx={x(last.date)} cy={y(last.value)} r={5} />
              <text className="value" x={x(last.date)} y={y(last.value) + (plan.length && y(planAt(last.date).value) <= y(last.value) ? 22 : -12)} textAnchor={elapsed(last.date) > 0.9 ? 'end' : elapsed(last.date) < 0.08 ? 'start' : 'middle'}>{format(last.value)}</text>
            </>
          )}
          {hit && (
            <>
              <line className="cross" x1={x(hit.date)} x2={x(hit.date)} y1={M.top} y2={H - M.bottom} />
              <circle className="point" cx={x(hit.date)} cy={y(hit.value)} r={5} />
            </>
          )}
        </svg>
      )}
      {hit && (
        <div className="tip" style={{ left: Math.min(Math.max(x(hit.date), 85), w - 85), top: 30 }}>
          <span>{hit.date.slice(8, 10)}. {MONTHS[Number(hit.date.slice(5, 7)) - 1]}</span>
          <strong>{format(hit.value)}</strong>
          {plan.length > 0 && <span>{planLabel}: {format(planAt(hit.date).value)}</span>}
        </div>
      )}
    </div>
  )
}

/** Säulen je Monat */
export function MonthColumns({ values, label, unit }: { values: number[]; label: string; unit: string }) {
  const [ref, { w }] = useSize<HTMLDivElement>()
  const [active, setActive] = useState<number | null>(null)
  const H = 280
  const max = Math.max(...values, 1)
  const slot = (w - 8) / 12
  const bw = Math.min(24, slot - 6)
  const h = (v: number) => (v / max) * (H - 54)
  return (
    <div className="chart" ref={ref}>
      {w > 0 && (
        <svg width={w} height={H} role="img" aria-label={`${label}: ${values.map((v, i) => `${MONTHS[i]} ${v}`).join(', ')}`} onPointerLeave={() => setActive(null)}>
          <line className="grid" x1={0} x2={w} y1={H - 26} y2={H - 26} />
          {values.map((v, i) => {
            const cx = 4 + slot * (i + 0.5)
            const [l, r, t, b] = [cx - bw / 2, cx + bw / 2, H - 26 - h(v), H - 26]
            const c = Math.min(4, h(v))
            return (
              <g key={MONTHS[i]} className={active !== null && active !== i ? 'dim' : undefined} onPointerEnter={() => setActive(i)} onPointerDown={() => setActive(i)}>
                <rect x={cx - slot / 2} y={0} width={slot} height={H} fill="transparent" />
                {v > 0 && <path className="column" d={`M${l} ${b}V${t + c}Q${l} ${t} ${l + c} ${t}H${r - c}Q${r} ${t} ${r} ${t + c}V${b}Z`} />}
                {v > 0 && <text className="value" x={cx} y={t - 7} textAnchor="middle">{v}</text>}
                <text className="tick" x={cx} y={H - 8} textAnchor="middle">{slot < 32 ? MONTHS[i][0] : MONTHS[i]}</text>
              </g>
            )
          })}
        </svg>
      )}
      {active !== null && (
        <div className="tip" style={{ left: Math.min(Math.max(4 + slot * (active + 0.5), 70), w - 70), top: 0 }}>
          <span>{MONTHS[active]}</span>
          <strong>{values[active]} {unit}</strong>
        </div>
      )}
    </div>
  )
}
