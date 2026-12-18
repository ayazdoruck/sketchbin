import { useEffect, useRef } from 'react'
import type { Viewport } from '../../state/uiStore'
import styles from './Rulers.module.css'

export const RULER_THICKNESS = 22

const RULER_COLORS = {
  light: { bg: '#ffffff', minorTick: '#d8d0bd', majorTick: '#8d836c', text: '#6b6354', border: '#e4ddcf' },
  dark: { bg: '#1e1c19', minorTick: '#322e28', majorTick: '#6b6354', text: '#a89f8e', border: '#322e28' },
}

/** Picks a "nice" (1/2/5 × power of ten) scene-unit spacing between major ticks so the on-screen gap
 * between them stays roughly `targetPx`, regardless of zoom — the same idea chart libraries use for
 * axis tick spacing. */
const niceStep = (targetPx: number, zoom: number): number => {
  const raw = targetPx / zoom
  const magnitude = 10 ** Math.floor(Math.log10(raw))
  const residual = raw / magnitude
  const niceResidual = residual > 5 ? 10 : residual > 2 ? 5 : residual > 1 ? 2 : 1
  return niceResidual * magnitude
}

type Orientation = 'horizontal' | 'vertical'

const drawRuler = (
  canvas: HTMLCanvasElement,
  lengthPx: number,
  orientation: Orientation,
  viewport: Viewport,
  theme: 'light' | 'dark',
) => {
  if (lengthPx <= 0) return
  const dpr = window.devicePixelRatio || 1
  const thickness = RULER_THICKNESS
  const w = orientation === 'horizontal' ? lengthPx : thickness
  const h = orientation === 'horizontal' ? thickness : lengthPx
  canvas.width = w * dpr
  canvas.height = h * dpr
  canvas.style.width = `${w}px`
  canvas.style.height = `${h}px`

  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  const c = RULER_COLORS[theme]
  ctx.fillStyle = c.bg
  ctx.fillRect(0, 0, w, h)
  ctx.font = '10px Inter, system-ui, sans-serif'
  ctx.textBaseline = 'alphabetic'

  const zoom = viewport.zoom
  const scroll = orientation === 'horizontal' ? viewport.scrollX : viewport.scrollY
  const step = niceStep(80, zoom)
  const minorStep = step / 5
  const sceneStart = -scroll
  const sceneEnd = sceneStart + lengthPx / zoom
  const firstTick = Math.floor(sceneStart / minorStep) * minorStep

  for (let s = firstTick; s <= sceneEnd; s += minorStep) {
    const pos = (s + scroll) * zoom
    const nearestMajor = Math.round(s / step) * step
    const isMajor = Math.abs(nearestMajor - s) < minorStep / 2
    const tickLen = isMajor ? 10 : 5
    ctx.strokeStyle = isMajor ? c.majorTick : c.minorTick
    ctx.beginPath()
    if (orientation === 'horizontal') {
      ctx.moveTo(pos + 0.5, thickness)
      ctx.lineTo(pos + 0.5, thickness - tickLen)
    } else {
      ctx.moveTo(thickness, pos + 0.5)
      ctx.lineTo(thickness - tickLen, pos + 0.5)
    }
    ctx.stroke()

    if (isMajor) {
      const label = String(Math.round(nearestMajor))
      ctx.fillStyle = c.text
      if (orientation === 'horizontal') {
        ctx.fillText(label, pos + 3, 11)
      } else {
        ctx.save()
        ctx.translate(11, pos - 3)
        ctx.rotate(-Math.PI / 2)
        ctx.fillText(label, 0, 0)
        ctx.restore()
      }
    }
  }

  ctx.strokeStyle = c.border
  ctx.beginPath()
  if (orientation === 'horizontal') {
    ctx.moveTo(0, thickness - 0.5)
    ctx.lineTo(w, thickness - 0.5)
  } else {
    ctx.moveTo(thickness - 0.5, 0)
    ctx.lineTo(thickness - 0.5, h)
  }
  ctx.stroke()
}

interface RulersProps {
  width: number
  height: number
  viewport: Viewport
  theme: 'light' | 'dark'
}

/** Horizontal + vertical tick-marked ruler bars plus the corner square where they meet. Lives in
 * the grid cells `CanvasStage.module.css` reserves for it (`stage[data-rulers='true']`) — genuinely
 * occupying screen space rather than overlaying the drawable canvas, so it never steals pointer
 * events from drawing near the edges. */
export const Rulers = ({ width, height, viewport, theme }: RulersProps) => {
  const hRef = useRef<HTMLCanvasElement>(null)
  const vRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (hRef.current) drawRuler(hRef.current, width, 'horizontal', viewport, theme)
    if (vRef.current) drawRuler(vRef.current, height, 'vertical', viewport, theme)
  }, [width, height, viewport, theme])

  return (
    <>
      <div className={styles.corner} aria-hidden="true" />
      <canvas ref={hRef} className={styles.hRuler} aria-hidden="true" />
      <canvas ref={vRef} className={styles.vRuler} aria-hidden="true" />
    </>
  )
}
