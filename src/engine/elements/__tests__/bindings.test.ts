import { describe, expect, it } from 'vitest'
import { computeBoundArrowUpdates, createBindingForPoint, resolveBindingPoint } from '../bindings'
import { createLinear, createRectangle, DEFAULT_STYLE } from '../factory'

describe('createBindingForPoint / resolveBindingPoint', () => {
  it('round-trips a point back to itself through a binding', () => {
    const shape = createRectangle(100, 100, DEFAULT_STYLE)
    shape.width = 200
    shape.height = 80
    const point = { x: 180, y: 120 }
    const binding = createBindingForPoint(shape, point)
    const resolved = resolveBindingPoint(shape, binding)
    expect(resolved.x).toBeCloseTo(point.x)
    expect(resolved.y).toBeCloseTo(point.y)
  })

  it('clamps the focus fraction to the shape bounds for a point outside it', () => {
    const shape = createRectangle(0, 0, DEFAULT_STYLE)
    shape.width = 100
    shape.height = 100
    const binding = createBindingForPoint(shape, { x: 500, y: -500 })
    expect(binding.focus.x).toBe(1)
    expect(binding.focus.y).toBe(0)
  })
})

describe('computeBoundArrowUpdates', () => {
  it('moves a bound arrow endpoint to follow its shape after the shape moves', () => {
    const shapeA = createRectangle(0, 0, DEFAULT_STYLE)
    shapeA.width = 100
    shapeA.height = 100
    const arrow = createLinear('arrow', 50, 50, DEFAULT_STYLE)
    arrow.points = [
      { x: 0, y: 0 },
      { x: 150, y: 0 },
    ]
    // Bind 90% of the way across shape A (an interior point), not at/beyond its edge.
    arrow.endBinding = createBindingForPoint(shapeA, { x: 90, y: 50 })

    // Shape A moves by (+40, +10).
    const movedShapeA = { ...shapeA, x: 40, y: 10 }
    const elements = { [shapeA.id]: movedShapeA, [arrow.id]: arrow }
    const updates = computeBoundArrowUpdates(elements, new Set([shapeA.id]))

    expect(updates).toHaveLength(1)
    const patch = updates[0].patch as { points: { x: number; y: number }[] }
    const newEndAbs = { x: arrow.x + patch.points[1].x, y: arrow.y + patch.points[1].y }
    // The binding's focus (0.9, 0.5) resolved against the shape's new position (40, 10, 100x100).
    expect(newEndAbs.x).toBeCloseTo(40 + 0.9 * 100)
    expect(newEndAbs.y).toBeCloseTo(10 + 0.5 * 100)
  })

  it('returns no updates when the moved shape has no bound arrows', () => {
    const shapeA = createRectangle(0, 0, DEFAULT_STYLE)
    const updates = computeBoundArrowUpdates({ [shapeA.id]: shapeA }, new Set([shapeA.id]))
    expect(updates).toHaveLength(0)
  })
})
