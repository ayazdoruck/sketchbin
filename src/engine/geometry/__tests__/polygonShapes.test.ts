import { describe, expect, it } from 'vitest'
import { starPoints, trianglePoints } from '../polygonShapes'
import { pointInPolygon } from '../vector'

describe('trianglePoints', () => {
  it('produces an apex centered on top and a base matching the box width', () => {
    const box = { x: 0, y: 0, width: 100, height: 60 }
    const pts = trianglePoints(box)
    expect(pts).toHaveLength(3)
    expect(pts[0]).toEqual({ x: 50, y: 0 }) // apex
    expect(pts[1]).toEqual({ x: 100, y: 60 }) // base right
    expect(pts[2]).toEqual({ x: 0, y: 60 }) // base left
  })

  it('contains its own centroid and excludes a point outside the box', () => {
    const box = { x: 0, y: 0, width: 100, height: 60 }
    const pts = trianglePoints(box)
    expect(pointInPolygon({ x: 50, y: 40 }, pts)).toBe(true)
    expect(pointInPolygon({ x: 5, y: 5 }, pts)).toBe(false) // near the top-left corner, outside the slanted edge
    expect(pointInPolygon({ x: 200, y: 200 }, pts)).toBe(false)
  })
})

describe('starPoints', () => {
  it('produces 10 vertices (5 outer + 5 inner) inscribed in the box', () => {
    const box = { x: 0, y: 0, width: 100, height: 100 }
    const pts = starPoints(box)
    expect(pts).toHaveLength(10)
    for (const p of pts) {
      expect(p.x).toBeGreaterThanOrEqual(-1)
      expect(p.x).toBeLessThanOrEqual(101)
      expect(p.y).toBeGreaterThanOrEqual(-1)
      expect(p.y).toBeLessThanOrEqual(101)
    }
  })

  it('contains its center and excludes a point far outside the box', () => {
    const box = { x: 0, y: 0, width: 100, height: 100 }
    const pts = starPoints(box)
    expect(pointInPolygon({ x: 50, y: 50 }, pts)).toBe(true)
    expect(pointInPolygon({ x: -50, y: -50 }, pts)).toBe(false)
  })

  it('excludes a point in the concave notch between two star points', () => {
    const box = { x: 0, y: 0, width: 100, height: 100 }
    const pts = starPoints(box)
    // Just outside the inner radius along the first inner vertex's angle is still inside the star's
    // convex-ish body near center, so instead assert the star is in fact non-convex: the point
    // exactly at the midpoint between two adjacent outer tips (near the rim, past the inner vertices)
    // falls outside the shape, which could not happen for a plain convex decagon.
    const outer = pts.filter((_, i) => i % 2 === 0)
    const midOfTwoTips = { x: (outer[0].x + outer[1].x) / 2, y: (outer[0].y + outer[1].y) / 2 }
    expect(pointInPolygon(midOfTwoTips, pts)).toBe(false)
  })
})
