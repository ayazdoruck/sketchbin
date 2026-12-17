import type { ElementMap, LinearElement, Point, PointBinding, SketchElement } from '../../types/elements'
import { isShape } from '../../types/elements'
import { clamp } from '../geometry/vector'

const BIND_PADDING = 16

/**
 * Find the topmost shape near `point` that an arrow/line endpoint can bind to. Rotation is ignored for
 * target detection (a documented simplification — binding works reliably for unrotated shapes, which
 * covers the common case).
 */
export const findBindableShapeAt = (
  elements: ElementMap,
  elementOrder: string[],
  point: Point,
  excludeId?: string,
): SketchElement | null => {
  for (let i = elementOrder.length - 1; i >= 0; i--) {
    const el = elements[elementOrder[i]]
    if (!el || el.id === excludeId || !isShape(el)) continue
    if (
      point.x >= el.x - BIND_PADDING &&
      point.x <= el.x + el.width + BIND_PADDING &&
      point.y >= el.y - BIND_PADDING &&
      point.y <= el.y + el.height + BIND_PADDING
    ) {
      return el
    }
  }
  return null
}

/** Record where on `shape`'s bounding box (as a 0..1 fraction) the endpoint should stay anchored. */
export const createBindingForPoint = (shape: SketchElement, point: Point): PointBinding => ({
  elementId: shape.id,
  focus: {
    x: clamp((point.x - shape.x) / Math.max(shape.width, 1), 0, 1),
    y: clamp((point.y - shape.y) / Math.max(shape.height, 1), 0, 1),
  },
  gap: 4,
})

/** Recompute the absolute scene point a binding currently resolves to, given the bound shape's latest geometry. */
export const resolveBindingPoint = (shape: SketchElement, binding: PointBinding): Point => ({
  x: shape.x + binding.focus.x * shape.width,
  y: shape.y + binding.focus.y * shape.height,
})

/**
 * After one or more shapes move/resize, snap every arrow/line endpoint bound to them back onto the
 * shape. Returns a list of {id, patch} updates ready for `sceneStore.updateElements`.
 */
export const computeBoundArrowUpdates = (
  elements: ElementMap,
  movedShapeIds: ReadonlySet<string>,
): Array<{ id: string; patch: Partial<SketchElement> }> => {
  const updates: Array<{ id: string; patch: Partial<SketchElement> }> = []

  for (const el of Object.values(elements)) {
    if (el.type !== 'line' && el.type !== 'arrow') continue
    const linear = el as LinearElement
    if (!linear.startBinding && !linear.endBinding) continue
    const boundToMovedShape =
      (linear.startBinding && movedShapeIds.has(linear.startBinding.elementId)) ||
      (linear.endBinding && movedShapeIds.has(linear.endBinding.elementId))
    if (!boundToMovedShape) continue

    const absolutePoints = linear.points.map((p) => ({ x: linear.x + p.x, y: linear.y + p.y }))

    if (linear.startBinding) {
      const shape = elements[linear.startBinding.elementId]
      if (shape) absolutePoints[0] = resolveBindingPoint(shape, linear.startBinding)
    }
    if (linear.endBinding) {
      const shape = elements[linear.endBinding.elementId]
      if (shape) absolutePoints[absolutePoints.length - 1] = resolveBindingPoint(shape, linear.endBinding)
    }

    const relativePoints = absolutePoints.map((p) => ({ x: p.x - linear.x, y: p.y - linear.y }))
    updates.push({ id: linear.id, patch: { points: relativePoints } as Partial<SketchElement> })
  }

  return updates
}
