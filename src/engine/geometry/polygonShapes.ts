import type { Point } from '../../types/elements'

interface Box {
  x: number
  y: number
  width: number
  height: number
}

/** Vertices (in scene space, unrotated) of a triangle inscribed in `box`, apex centered on top. */
export const trianglePoints = (box: Box): Point[] => [
  { x: box.x + box.width / 2, y: box.y },
  { x: box.x + box.width, y: box.y + box.height },
  { x: box.x, y: box.y + box.height },
]

/** Vertices of a regular `sides`-gon inscribed in `box`, first vertex at the top — same angle
 * convention as `trianglePoints`/`starPoints` so all fixed-vertex shapes read consistently. */
export const polygonPoints = (box: Box, sides: number): Point[] => {
  const cx = box.x + box.width / 2
  const cy = box.y + box.height / 2
  const rx = box.width / 2
  const ry = box.height / 2
  const step = (Math.PI * 2) / sides
  const points: Point[] = []
  for (let i = 0; i < sides; i++) {
    const angle = i * step - Math.PI / 2
    points.push({ x: cx + Math.cos(angle) * rx, y: cy + Math.sin(angle) * ry })
  }
  return points
}

const STAR_POINTS = 5
const STAR_INNER_RADIUS_RATIO = 0.42

/** Vertices of a classic 5-point star inscribed in `box`. Point count and inner-radius ratio are
 * fixed constants, not per-element properties — see types/elements.ts#StarElement. */
export const starPoints = (box: Box): Point[] => {
  const cx = box.x + box.width / 2
  const cy = box.y + box.height / 2
  const outerRx = box.width / 2
  const outerRy = box.height / 2
  const innerRx = outerRx * STAR_INNER_RADIUS_RATIO
  const innerRy = outerRy * STAR_INNER_RADIUS_RATIO
  const points: Point[] = []
  const step = Math.PI / STAR_POINTS
  for (let i = 0; i < STAR_POINTS * 2; i++) {
    // Angle offset so the first outer point sits at the top, matching the triangle/diamond convention.
    const angle = i * step - Math.PI / 2
    const [rx, ry] = i % 2 === 0 ? [outerRx, outerRy] : [innerRx, innerRy]
    points.push({ x: cx + Math.cos(angle) * rx, y: cy + Math.sin(angle) * ry })
  }
  return points
}
