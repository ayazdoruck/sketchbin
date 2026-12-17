import type { ResizeHandle } from '../geometry/hitTest'
import type { Point } from '../../types/elements'

export interface ResizeBox {
  x: number
  y: number
  width: number
  height: number
}

const MIN_SIZE = 4

/**
 * Compute a new bounding box when dragging `handle` from `origin` (the box before the drag started)
 * by `dx`/`dy` scene-space delta. `keepAspect` locks width/height ratio (Shift). `fromCenter` resizes
 * symmetrically around the box center (Alt).
 */
export const resizeBox = (
  origin: ResizeBox,
  handle: Exclude<ResizeHandle, 'rotation'>,
  dx: number,
  dy: number,
  keepAspect: boolean,
  fromCenter: boolean,
): ResizeBox => {
  let { x, y, width, height } = origin
  const aspect = origin.width / Math.max(origin.height, 1e-6)

  const left = handle.includes('w')
  const right = handle.includes('e')
  const top = handle.includes('n')
  const bottom = handle.includes('s')

  if (left) {
    width = origin.width - dx
    x = origin.x + dx
  }
  if (right) {
    width = origin.width + dx
  }
  if (top) {
    height = origin.height - dy
    y = origin.y + dy
  }
  if (bottom) {
    height = origin.height + dy
  }

  if (keepAspect && (left || right) && (top || bottom)) {
    const targetHeight = width / aspect
    if (top) y -= targetHeight - height
    height = targetHeight
  } else if (keepAspect && (left || right)) {
    const targetHeight = width / aspect
    y -= (targetHeight - height) / 2
    height = targetHeight
  } else if (keepAspect && (top || bottom)) {
    const targetWidth = height * aspect
    x -= (targetWidth - width) / 2
    width = targetWidth
  }

  if (fromCenter) {
    // Mirror the dragged edge's movement onto the opposite edge too, so the box grows/shrinks
    // symmetrically about its original center instead of only on the side being dragged.
    const cx = origin.x + origin.width / 2
    const cy = origin.y + origin.height / 2
    width = origin.width + (width - origin.width) * 2
    height = origin.height + (height - origin.height) * 2
    x = cx - width / 2
    y = cy - height / 2
  }

  if (width < MIN_SIZE) {
    width = MIN_SIZE
    if (left) x = origin.x + origin.width - MIN_SIZE
  }
  if (height < MIN_SIZE) {
    height = MIN_SIZE
    if (top) y = origin.y + origin.height - MIN_SIZE
  }

  return { x, y, width, height }
}

/** Scale a set of relative points (line/draw) to match a box resized from `origin` to `next`. */
export const scalePoints = (points: Point[], origin: ResizeBox, next: ResizeBox): Point[] => {
  const sx = origin.width === 0 ? 1 : next.width / origin.width
  const sy = origin.height === 0 ? 1 : next.height / origin.height
  return points.map((p) => ({ x: p.x * sx, y: p.y * sy }))
}

export const angleBetween = (center: Point, point: Point): number =>
  Math.atan2(point.y - center.y, point.x - center.x) + Math.PI / 2

/** Snap an angle (radians) to the nearest 15-degree increment. */
export const snapAngle = (angle: number): number => {
  const step = Math.PI / 12
  return Math.round(angle / step) * step
}
