import type { Options as RoughOptions } from 'roughjs/bin/core'
import type { SketchElement } from '../../types/elements'

/** How pronounced the hand-drawn wobble looks for `roughness: 'sketchy'` elements. */
const SKETCHY_ROUGHNESS = 1.5
const SKETCHY_BOWING = 1.3

const strokeDashFor = (el: SketchElement): number[] | undefined => {
  if (el.strokeStyle === 'dashed') return [el.strokeWidth * 3, el.strokeWidth * 2.2]
  if (el.strokeStyle === 'dotted') return [el.strokeWidth * 0.6, el.strokeWidth * 1.8]
  return undefined
}

/** Stroke-only RoughJS options (no fill) for a sketchy-rendered element, e.g. lines/arrows. */
export const strokeRoughOptions = (el: SketchElement): RoughOptions => ({
  seed: el.seed || 1,
  roughness: SKETCHY_ROUGHNESS,
  bowing: SKETCHY_BOWING,
  stroke: el.strokeColor,
  strokeWidth: el.strokeWidth,
  strokeLineDash: strokeDashFor(el),
})

/** Full stroke + fill RoughJS options for a closed shape. */
export const shapeRoughOptions = (el: SketchElement): RoughOptions => {
  const base = strokeRoughOptions(el)
  if (el.backgroundColor === 'transparent') return base
  return {
    ...base,
    fill: el.backgroundColor,
    fillStyle: el.fillStyle,
    fillWeight: el.fillStyle === 'solid' ? undefined : Math.max(1, el.strokeWidth * 0.6),
    hachureGap: Math.max(4, el.strokeWidth * 4),
  }
}

/** A filled (solid) rough shape, e.g. a triangular/dot arrowhead drawn in the stroke color. */
export const filledHeadRoughOptions = (el: SketchElement): RoughOptions => ({
  seed: el.seed || 1,
  roughness: SKETCHY_ROUGHNESS * 0.6,
  bowing: SKETCHY_BOWING * 0.6,
  stroke: el.strokeColor,
  strokeWidth: Math.max(1, el.strokeWidth * 0.6),
  fill: el.strokeColor,
  fillStyle: 'solid',
})

/** Build an SVG path `d` string for a rectangle with rounded corners, usable by `rc.path()`. */
export const roundedRectPath = (x: number, y: number, width: number, height: number, radius: number): string => {
  const r = Math.min(radius, width / 2, height / 2)
  return `M ${x + r} ${y} L ${x + width - r} ${y} A ${r} ${r} 0 0 1 ${x + width} ${y + r} L ${x + width} ${y + height - r} A ${r} ${r} 0 0 1 ${x + width - r} ${y + height} L ${x + r} ${y + height} A ${r} ${r} 0 0 1 ${x} ${y + height - r} L ${x} ${y + r} A ${r} ${r} 0 0 1 ${x + r} ${y} Z`
}
