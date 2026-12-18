import type { Point, SketchElement } from '../../types/elements'
import { elementCenter, rotatedElementBounds } from './bounds'
import { absolutePoints } from './bounds'
import { distanceToSegment, pointInPolygon, rotatePoint } from './vector'
import { polygonPoints, starPoints, trianglePoints } from './polygonShapes'

/** Transform a scene point into an element's local (unrotated) coordinate space. */
const toLocal = (p: Point, el: SketchElement): Point => {
  if (el.angle === 0) return p
  return rotatePoint(p, elementCenter(el), -el.angle)
}

const hitRectangle = (local: Point, el: SketchElement, tolerance: number): boolean =>
  local.x >= el.x - tolerance &&
  local.x <= el.x + el.width + tolerance &&
  local.y >= el.y - tolerance &&
  local.y <= el.y + el.height + tolerance

const hitEllipse = (local: Point, el: SketchElement, tolerance: number): boolean => {
  const rx = el.width / 2 + tolerance
  const ry = el.height / 2 + tolerance
  if (rx <= 0 || ry <= 0) return false
  const cx = el.x + el.width / 2
  const cy = el.y + el.height / 2
  const nx = (local.x - cx) / rx
  const ny = (local.y - cy) / ry
  return nx * nx + ny * ny <= 1
}

const hitDiamond = (local: Point, el: SketchElement, tolerance: number): boolean => {
  const cx = el.x + el.width / 2
  const cy = el.y + el.height / 2
  const hw = el.width / 2 + tolerance
  const hh = el.height / 2 + tolerance
  if (hw <= 0 || hh <= 0) return false
  return Math.abs(local.x - cx) / hw + Math.abs(local.y - cy) / hh <= 1
}

/** Shared by triangle/star: inflate the bounding box by `tolerance` on each side (a reasonable
 * approximation of a uniform click-tolerance margin for a concave/angular polygon) and ray-cast. */
const hitPolygonShape = (
  local: Point,
  el: SketchElement,
  tolerance: number,
  pointsFn: (box: { x: number; y: number; width: number; height: number }) => Point[],
): boolean => {
  const box = { x: el.x - tolerance, y: el.y - tolerance, width: el.width + tolerance * 2, height: el.height + tolerance * 2 }
  if (box.width <= 0 || box.height <= 0) return false
  return pointInPolygon(local, pointsFn(box))
}

const hitLinear = (point: Point, el: SketchElement, tolerance: number): boolean => {
  const pts = absolutePoints(el)
  for (let i = 0; i < pts.length - 1; i++) {
    if (distanceToSegment(point, pts[i], pts[i + 1]) <= tolerance) return true
  }
  return false
}

/**
 * Does `point` (scene space) hit `el`? `tolerance` is in scene units (pre-divided by zoom by the caller)
 * so thin shapes and lines remain easy to click at any zoom level. `includeLocked` exists for the
 * context-menu hit test, which must still be able to find a locked element (to offer "Unlock") even
 * though ordinary click/marquee selection deliberately skips locked elements.
 */
export const hitTestElement = (point: Point, el: SketchElement, tolerance = 4, includeLocked = false): boolean => {
  if (el.locked && !includeLocked) return false
  const local = toLocal(point, el)
  switch (el.type) {
    case 'rectangle':
    case 'image':
    case 'text':
    case 'frame':
      return hitRectangle(local, el, tolerance)
    case 'ellipse':
      return hitEllipse(local, el, tolerance)
    case 'diamond':
      return hitDiamond(local, el, tolerance)
    case 'triangle':
      return hitPolygonShape(local, el, tolerance, trianglePoints)
    case 'star':
      return hitPolygonShape(local, el, tolerance, starPoints)
    case 'polygon':
      return hitPolygonShape(local, el, tolerance, (box) => polygonPoints(box, el.sides))
    case 'line':
    case 'arrow':
    case 'draw':
      return hitLinear(point, el, tolerance)
    default:
      return false
  }
}

/** Does `point` land inside the element's filled interior (used for background-fill click targets)? */
export const hitTestElementFill = (point: Point, el: SketchElement, includeLocked = false): boolean => {
  if (el.locked && !includeLocked) return false
  if (el.backgroundColor === 'transparent' && el.type !== 'text') return hitTestElement(point, el, 4, includeLocked)
  const local = toLocal(point, el)
  switch (el.type) {
    case 'rectangle':
    case 'image':
    case 'text':
      return hitRectangle(local, el, 0)
    case 'ellipse':
      return hitEllipse(local, el, 0)
    case 'diamond':
      return hitDiamond(local, el, 0)
    case 'triangle':
      return hitPolygonShape(local, el, 0, trianglePoints)
    case 'star':
      return hitPolygonShape(local, el, 0, starPoints)
    case 'polygon':
      return hitPolygonShape(local, el, 0, (box) => polygonPoints(box, el.sides))
    default:
      return hitTestElement(point, el, 4, includeLocked)
  }
}

export type ResizeHandle =
  | 'n'
  | 's'
  | 'e'
  | 'w'
  | 'ne'
  | 'nw'
  | 'se'
  | 'sw'
  | 'rotation'

export interface HandleHit {
  handle: ResizeHandle
  position: Point
}

/** Screen-space (pre-zoom) handle positions for a selection bounding box, before rotation is applied. */
export const getHandlePositions = (
  bounds: { minX: number; minY: number; maxX: number; maxY: number },
  rotationOffset: number,
): HandleHit[] => {
  const { minX, minY, maxX, maxY } = bounds
  const midX = (minX + maxX) / 2
  const midY = (minY + maxY) / 2
  return [
    { handle: 'nw', position: { x: minX, y: minY } },
    { handle: 'n', position: { x: midX, y: minY } },
    { handle: 'ne', position: { x: maxX, y: minY } },
    { handle: 'e', position: { x: maxX, y: midY } },
    { handle: 'se', position: { x: maxX, y: maxY } },
    { handle: 's', position: { x: midX, y: maxY } },
    { handle: 'sw', position: { x: minX, y: maxY } },
    { handle: 'w', position: { x: minX, y: midY } },
    { handle: 'rotation', position: { x: midX, y: minY - rotationOffset } },
  ]
}

export const findHandleAt = (
  point: Point,
  bounds: { minX: number; minY: number; maxX: number; maxY: number },
  angle: number,
  handleRadius: number,
  rotationOffset: number,
): ResizeHandle | null => {
  const center = { x: (bounds.minX + bounds.maxX) / 2, y: (bounds.minY + bounds.maxY) / 2 }
  const local = angle === 0 ? point : rotatePoint(point, center, -angle)
  const handles = getHandlePositions(bounds, rotationOffset)
  for (const h of handles) {
    if (Math.hypot(local.x - h.position.x, local.y - h.position.y) <= handleRadius) return h.handle
  }
  return null
}

export const elementsIntersectRect = (
  elements: SketchElement[],
  rect: { minX: number; minY: number; maxX: number; maxY: number },
): SketchElement[] =>
  elements.filter((el) => {
    if (el.locked) return false
    const b = rotatedElementBounds(el)
    return !(b.maxX < rect.minX || b.minX > rect.maxX || b.maxY < rect.minY || b.minY > rect.maxY)
  })
