// Anordnung der Mindmap. Breit: Jahr in der Mitte, Bereiche als Sonnen darum, Ziele als Strahlen.
// Hochkant: Jahr oben, Bereiche abwechselnd links und rechts, Ziele daneben.
import type { AreaId } from '../types'
import { AREAS } from './areas'

export interface Box {
  x: number
  y: number
  w: number
  h: number
}
export interface AreaLayout {
  id: AreaId
  sun: Box
  goals: Box[]
  /** Anzahl nicht gezeigter Ziele; > 0 = letzte Fläche ist „+n weitere“ */
  more: number
}
export interface Layout {
  wide: boolean
  scale: number
  height: number
  center: Box
  year: Box
  areas: AreaLayout[]
  retro: Box
}

const CW = 1300
const CH = 760
const around = (x: number, y: number, w: number, h: number): Box => ({ x: x - w / 2, y: y - h / 2, w, h })

function visible(count: number, max: number) {
  const more = count > max ? count - max + 1 : 0
  return { slots: Math.min(count, max), more }
}

export function layout(w: number, h: number, counts: Record<AreaId, number>): Layout {
  const s = Math.min(w / CW, h / CH, 1.25)
  return s >= 0.78 ? wide(w, h, s, counts) : tall(w, counts)
}

function wide(w: number, h: number, s: number, counts: Record<AreaId, number>): Layout {
  const ox = (w - CW * s) / 2
  const oy = (h - CH * s) / 2
  const place = (b: Box): Box => ({ x: ox + b.x * s, y: oy + b.y * s, w: b.w * s, h: b.h * s })
  const [GW, GH, R] = [250, 48, 128]
  const spots: Record<AreaId, [number, number]> = {
    familie: [650, 178],
    lena: [357, 235],
    christoph: [943, 235],
    aktien: [357, 565],
    immobilien: [943, 565],
  }
  const TOP: Record<number, Array<[number, number]>> = {
    1: [[650, 48]],
    2: [[515, 48], [785, 48]],
    3: [[386, 62], [650, 48], [914, 62]],
    4: [[386, 48], [650, 48], [914, 48], [430, 106]],
    5: [[386, 48], [650, 48], [914, 48], [430, 106], [870, 106]],
  }
  return {
    wide: true,
    scale: s,
    height: h,
    center: place(around(650, 400, 168, 168)),
    retro: place(around(650, 590, R, R)),
    year: place(around(650, 714, 300, 56)),
    areas: AREAS.map(({ id }) => {
      const [x, y] = spots[id]
      const { slots, more } = visible(counts[id], id === 'familie' ? 5 : 6)
      const left = x < 650
      const goals =
        id === 'familie'
          ? (TOP[slots] ?? []).map(([gx, gy]) => around(gx, gy, GW, GH))
          : Array.from({ length: slots }, (_, i) => {
              const k = i - (slots - 1) / 2
              const bend = Math.min(26, k * k * 7)
              return around(left ? 135 + bend : CW - 135 - bend, y + k * (slots > 5 ? 55 : 58), GW, GH)
            })
      return { id, more, sun: place(around(x, y, R, R)), goals: goals.map(place) }
    }),
  }
}

function tall(w: number, counts: Record<AreaId, number>): Layout {
  const W = Math.min(w, 620)
  const off = (w - W) / 2
  const [R, GH, GAP, PAD] = [104, 50, 10, 14]
  const gx = PAD + R + 22
  let y = 226
  const areas = AREAS.map(({ id }, i): AreaLayout => {
    const { slots, more } = visible(counts[id], 6)
    const block = Math.max(R, slots * (GH + GAP) - GAP)
    const left = i % 2 === 0
    const sun = { x: off + (left ? PAD : W - PAD - R), y: y + (block - R) / 2, w: R, h: R }
    const gw = W - gx - PAD
    const goals = Array.from({ length: slots }, (_, k) => ({
      x: off + (left ? gx : PAD),
      y: y + (block - (slots * (GH + GAP) - GAP)) / 2 + k * (GH + GAP),
      w: gw,
      h: GH,
    }))
    y += block + 40
    return { id, sun, goals, more }
  })
  const retro = around(w / 2, y + R / 2 + 6, R + 16, R + 16)
  y += R + 40
  return {
    wide: false,
    retro,
    scale: 1,
    height: y + 80, // Platz für die Navigationsleiste
    center: around(w / 2, 74, 128, 128),
    year: around(w / 2, 178, Math.min(290, W - 28), 58),
    areas,
  }
}

const mid = (b: Box) => [b.x + b.w / 2, b.y + b.h / 2] as const

/** Geschwungener Ast zwischen zwei Flächen; breit waagerecht, hochkant senkrecht herausgeführt */
export function branch(a: Box, b: Box, vertical: boolean): string {
  const [x1, y1] = mid(a)
  const [x2, y2] = mid(b)
  const f = (n: number) => n.toFixed(1)
  return vertical
    ? `M${f(x1)} ${f(y1)}C${f(x1)} ${f((y1 + y2) / 2)} ${f(x2)} ${f((y1 + y2) / 2)} ${f(x2)} ${f(y2)}`
    : `M${f(x1)} ${f(y1)}C${f((x1 + x2) / 2)} ${f(y1)} ${f((x1 + x2) / 2)} ${f(y2)} ${f(x2)} ${f(y2)}`
}

/** Punkt am Rand von `b`, der `from` am nächsten liegt: Strahlen enden dort, statt durch das Glas zu laufen */
export function edge(from: Box, b: Box): Box {
  const [fx, fy] = mid(from)
  const [bx, by] = mid(b)
  const side = Math.abs(fx - bx) > b.w / 2
  return side
    ? { x: fx > bx ? b.x + b.w : b.x, y: by, w: 0, h: 0 }
    : { x: bx, y: fy > by ? b.y + b.h : b.y, w: 0, h: 0 }
}
