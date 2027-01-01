// Die angeklickte Fläche dreht sich um die eigene Achse, wächst dabei auf Bildschirmgröße und zeigt
// auf der Rückseite die Informationen. Die Ebene darunter zoomt gleichzeitig auf die Fläche zu.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { closePanel, origins } from '../lib/nav'
import { Icon } from './ui'

/** Dauer von Drehung und Zoom in ms; das CSS nutzt denselben Wert als --dauer */
const DURATION = 700
document.documentElement.style.setProperty('--dauer', `${DURATION}ms`)
const EASING = 'cubic-bezier(.62,.02,.2,1)'

interface Rect { x: number; y: number; w: number; h: number }

/** Position ohne Transformationen, damit der laufende Zoom die Messung nicht verfälscht */
function restingRect(el: HTMLElement): Rect {
  let x = 0
  let y = 0
  for (let n: HTMLElement | null = el; n; n = n.offsetParent as HTMLElement | null) {
    x += n.offsetLeft
    y += n.offsetTop
    if (n !== el) {
      x -= n.scrollLeft
      y -= n.scrollTop
    }
  }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight }
}

function findOrigin(key: string, below: HTMLElement | null): HTMLElement | null {
  const known = origins.get(key)
  if (known?.isConnected && known.offsetWidth) return known
  return below?.querySelector<HTMLElement>(`[data-flip="${CSS.escape(key)}"]`) ?? null
}

/** Beim ersten Laden stehen Flächen aus der Adresse sofort offen */
let started = false
export const markStarted = () => { started = true }

export function FlipPanel({ id, ton, front, title, closing, covered, landing, onClosed, children }: {
  id: string
  /** Fläche, auf die sich das Panel zudreht (beim Sprung über mehrere Ebenen nicht die eigene) */
  landing: string
  ton?: string
  front: ReactNode
  title: string
  closing: boolean
  covered: boolean
  onClosed: () => void
  children: ReactNode
}) {
  const scene = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const closeBtn = useRef<HTMLButtonElement>(null)
  const running = useRef<Animation[]>([])
  const [open, setOpen] = useState(!started)

  const below = useCallback(() => {
    // Die nächste Ebene darunter, die offen bleibt
    let el = scene.current?.previousElementSibling
    while (el?.classList.contains('schliesst')) el = el.previousElementSibling
    return el as HTMLElement | null
  }, [])

  /** Animation von der Ursprungsfläche zum vollen Bild; ohne Ursprung oder mit reduzierter Bewegung nur einblenden */
  const play = useCallback((direction: 'normal' | 'reverse', target: string, fade = false) => {
    const c = card.current!
    const from = fade ? null : findOrigin(target, below())
    const timing: KeyframeAnimationOptions = { duration: DURATION, easing: EASING, fill: 'both', direction }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!from || reduced) {
      c.classList.add('ist-offen')
      return [c.animate([{ opacity: 0 }, { opacity: 1 }], { ...timing, duration: 180 })]
    }
    c.classList.remove('ist-offen')
    const o = restingRect(from)
    const end: Rect = { x: c.offsetLeft, y: c.offsetTop, w: c.offsetWidth, h: c.offsetHeight }
    const round = getComputedStyle(from).borderTopLeftRadius
    const radius = round.endsWith('%') ? `${o.w / 2}px` : round
    const layer = below()
    layer?.style.setProperty('--zoom-x', `${o.x + o.w / 2}px`)
    layer?.style.setProperty('--zoom-y', `${o.y + o.h / 2 + (layer ? layer.scrollTop - layer.offsetTop : 0)}px`)
    const px = (r: Rect) => ({ left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px`, right: 'auto', bottom: 'auto' })
    return [
      c.animate(
        [
          { ...px(o), borderRadius: radius, transform: 'rotateY(0deg)' },
          { ...px(end), borderRadius: getComputedStyle(c).borderTopLeftRadius, transform: 'rotateY(180deg)' },
        ],
        timing,
      ),
      // Der Inhalt behält seine endgültige Breite und wächst mit, statt während der Drehung umzubrechen
      body.current!.animate(
        [
          { width: `${end.w}px`, height: `${end.h}px`, transform: `scale(${o.w / end.w}, ${o.h / end.h})` },
          { width: `${end.w}px`, height: `${end.h}px`, transform: 'scale(1, 1)' },
        ],
        timing,
      ),
    ]
  }, [below])

  /** Erst die offene Ansicht zeichnen, dann die Animation lösen: sonst blitzt für ein Bild die Vorderseite auf */
  const finishOpen = useCallback(() => {
    flushSync(() => setOpen(true))
    running.current.forEach((a) => a.cancel())
    running.current = []
  }, [])

  useLayoutEffect(() => {
    if (!started) return
    const anims = play('normal', id)
    running.current = anims
    anims[0].onfinish = finishOpen
    return () => anims.forEach((a) => a.cancel())
  }, [play, id, finishOpen])

  useEffect(() => {
    closeBtn.current?.focus({ preventScroll: true })
  }, [])

  const done = useRef(onClosed)
  useEffect(() => { done.current = onClosed })

  const wasClosing = useRef(false)
  useLayoutEffect(() => {
    if (closing === wasClosing.current) return
    wasClosing.current = closing
    // Läuft noch eine Drehung, geht es von dort aus zurück, sonst von der offenen Fläche
    if (running.current.length) running.current.forEach((a) => a.reverse())
    else if (closing) running.current = play('reverse', landing, covered)
    setOpen(false)
    if (!running.current.length) return
    running.current[0].onfinish = () => {
      if (closing) {
        if (!covered) findOrigin(landing, below())?.focus({ preventScroll: true })
        origins.delete(id)
        origins.delete(landing)
        done.current()
      } else finishOpen()
    }
  }, [closing, play, below, id, landing, covered, finishOpen])

  return (
    <div ref={scene} className={`szene${closing ? ' schliesst' : ''}`} data-ton={ton} inert={covered || closing} role="region" aria-label={title}>
      <div className="szene-zoom" data-covered={covered || undefined}>
        <div ref={card} className={`karte${open ? ' ist-offen' : ''}`}>
          <div className="seite vorn" aria-hidden="true">{front}</div>
          <div className="seite hinten">
            <div ref={body} className="hinten-inhalt">
              <header className="karte-kopf">
                <button ref={closeBtn} type="button" className="rund" onClick={closePanel} aria-label="Zurück">
                  <Icon name="zurueck" />
                </button>
                <h2>{title}</h2>
              </header>
              <div className="karte-text">{children}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
