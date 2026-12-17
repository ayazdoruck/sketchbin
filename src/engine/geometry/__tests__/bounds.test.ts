import { describe, expect, it } from 'vitest'
import { normalizeRelativePoints, rotatedElementBounds } from '../bounds'
import { createRectangle } from '../../elements/factory'
import { DEFAULT_STYLE } from '../../elements/factory'

describe('rotatedElementBounds', () => {
  it('matches the plain bounding box when angle is 0', () => {
    const el = createRectangle(10, 20, DEFAULT_STYLE)
    el.width = 100
    el.height = 50
    const b = rotatedElementBounds(el)
    expect(b).toEqual({ minX: 10, minY: 20, maxX: 110, maxY: 70 })
  })

  it('expands to contain all four corners when rotated 45 degrees', () => {
    const el = createRectangle(0, 0, DEFAULT_STYLE)
    el.width = 100
    el.height = 100
    el.angle = Math.PI / 4
    const b = rotatedElementBounds(el)
    // A 100x100 square rotated 45 degrees has a diagonal of 100*sqrt(2) ~= 141.42
    expect(b.maxX - b.minX).toBeCloseTo(100 * Math.SQRT2, 1)
    expect(b.maxY - b.minY).toBeCloseTo(100 * Math.SQRT2, 1)
  })
})

describe('normalizeRelativePoints', () => {
  it('recenters points so the bounding box starts at the minimum', () => {
    const result = normalizeRelativePoints([
      { x: 50, y: 50 },
      { x: 150, y: 90 },
    ])
    expect(result.x).toBe(50)
    expect(result.y).toBe(50)
    expect(result.width).toBe(100)
    expect(result.height).toBe(40)
    expect(result.points).toEqual([
      { x: 0, y: 0 },
      { x: 100, y: 40 },
    ])
  })

  it('never produces a zero-sized box for a single point', () => {
    const result = normalizeRelativePoints([{ x: 5, y: 5 }])
    expect(result.width).toBeGreaterThanOrEqual(1)
    expect(result.height).toBeGreaterThanOrEqual(1)
  })
})
