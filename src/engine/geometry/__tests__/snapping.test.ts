import { describe, expect, it } from 'vitest'
import { computeSnap } from '../snapping'

describe('computeSnap', () => {
  it('snaps a left edge to a nearby other element\'s left edge and reports a vertical guide', () => {
    const dragged = { minX: 103, minY: 200, maxX: 203, maxY: 300 }
    const other = { minX: 100, minY: 0, maxX: 150, maxY: 50 }
    const result = computeSnap(dragged, [other], 6)
    expect(result.dx).toBe(-3) // moves dragged's left edge from 103 to 100
    expect(result.dy).toBe(0)
    expect(result.guides).toHaveLength(1)
    expect(result.guides[0]).toMatchObject({ orientation: 'vertical', position: 100 })
  })

  it('snaps centers to centers on both axes independently', () => {
    // dragged center: (105, 55); other center: (100, 50) — both within threshold
    const dragged = { minX: 80, minY: 30, maxX: 130, maxY: 80 }
    const other = { minX: 50, minY: 0, maxX: 150, maxY: 100 }
    const result = computeSnap(dragged, [other], 6)
    expect(result.dx).toBe(-5)
    expect(result.dy).toBe(-5)
  })

  it('returns no snap when nothing is within the threshold', () => {
    const dragged = { minX: 0, minY: 0, maxX: 50, maxY: 50 }
    const other = { minX: 500, minY: 500, maxX: 600, maxY: 600 }
    const result = computeSnap(dragged, [other], 6)
    expect(result.dx).toBe(0)
    expect(result.dy).toBe(0)
    expect(result.guides).toHaveLength(0)
  })

  it('picks the closest candidate among several that are each within threshold', () => {
    const dragged = { minX: 0, minY: 0, maxX: 100, maxY: 100 }
    // only maxX (98) is close to anything of dragged's; minX/centerX are far outside the threshold
    const nearer = { minX: -500, minY: 0, maxX: 98, maxY: 10 }
    // only minX (103) is close to anything of dragged's, and it's a worse match than `nearer`
    const farther = { minX: 103, minY: 0, maxX: 600, maxY: 10 }
    const result = computeSnap(dragged, [nearer, farther], 6)
    expect(result.dx).toBe(-2) // maxX 100 -> 98, the closer of the two matches
  })

  it('produces one guide per matching element when several share the same winning position', () => {
    const dragged = { minX: 0, minY: 0, maxX: 100, maxY: 10 } // right edge at 100
    // both elements' left edges sit exactly at 100; their other candidates are all far outside
    // the threshold, so each contributes exactly one match and there's no ambiguity about the winner
    const a = { minX: 100, minY: 200, maxX: 220, maxY: 210 }
    const b = { minX: 100, minY: 300, maxX: 250, maxY: 310 }
    const result = computeSnap(dragged, [a, b], 6)
    expect(result.dx).toBe(0)
    expect(result.guides.filter((g) => g.orientation === 'vertical')).toHaveLength(2)
  })
})
