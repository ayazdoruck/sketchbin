import type { Point, SketchElement } from '../../types/elements'
import { isLinear } from '../../types/elements'
import { rotatePoint } from './vector'

export interface Bounds {
  minX: number
  minY: number
  maxX: number
  maxY: number
}

export const elementBounds = (el: SketchElement): Bounds => ({
  minX: el.x,
  minY: el.y,
  maxX: el.x + el.width,
  maxY: el.y + el.height,
})

export const boundsCenter = (b: Bounds): Point => ({
  x: (b.minX + b.maxX) / 2,
  y: (b.minY + b.maxY) / 2,
})

export const elementCenter = (el: SketchElement): Point => ({
  x: el.x + el.width / 2,
  y: el.y + el.height / 2,
})

/** Axis-aligned bounding box of an element after its rotation is applied. */
export const rotatedElementBounds = (el: SketchElement): Bounds => {
  if (el.angle === 0) return elementBounds(el)
  const center = elementCenter(el)
  const corners: Point[] = [
    { x: el.x, y: el.y },
    { x: el.x + el.width, y: el.y },
    { x: el.x + el.width, y: el.y + el.height },
    { x: el.x, y: el.y + el.height },
  ].map((p) => rotatePoint(p, center, el.angle))
  const xs = corners.map((p) => p.x)
  const ys = corners.map((p) => p.y)
  return { minX: Math.min(...xs), minY: Math.min(...ys), maxX: Math.max(...xs), maxY: Math.max(...ys) }
}

export const mergeBounds = (list: Bounds[]): Bounds => {
  const minX = Math.min(...list.map((b) => b.minX))
  const minY = Math.min(...list.map((b) => b.minY))
  const maxX = Math.max(...list.map((b) => b.maxX))
  const maxY = Math.max(...list.map((b) => b.maxY))
  return { minX, minY, maxX, maxY }
}

export const boundsFromPoints = (points: Point[]): Bounds => {
  const xs = points.map((p) => p.x)
  const ys = points.map((p) => p.y)
  return { minX: Math.min(...xs), minY: Math.min(...ys), maxX: Math.max(...xs), maxY: Math.max(...ys) }
}

/** Recompute x/y/width/height for a linear/draw element from its (relative) points, keeping points relative. */
export const normalizeRelativePoints = (
  points: Point[],
): { x: number; y: number; width: number; height: number; points: Point[] } => {
  const b = boundsFromPoints(points)
  const width = Math.max(1, b.maxX - b.minX)
  const height = Math.max(1, b.maxY - b.minY)
  return {
    x: b.minX,
    y: b.minY,
    width,
    height,
    points: points.map((p) => ({ x: p.x - b.minX, y: p.y - b.minY })),
  }
}

export const absolutePoints = (el: SketchElement): Point[] => {
  if (!isLinear(el) && el.type !== 'draw') return []
  const pts = el.points.map((p) => ({ x: el.x + p.x, y: el.y + p.y }))
  const center = elementCenter(el)
  return el.angle === 0 ? pts : pts.map((p) => rotatePoint(p, center, el.angle))
}
