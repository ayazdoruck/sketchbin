import { describe, expect, it } from 'vitest'
import { resizeBox } from '../resize'

const origin = { x: 0, y: 0, width: 100, height: 50 }

describe('resizeBox', () => {
  it('grows from the southeast handle without moving the origin corner', () => {
    const next = resizeBox(origin, 'se', 20, 10, false, false)
    expect(next).toEqual({ x: 0, y: 0, width: 120, height: 60 })
  })

  it('moves x and shrinks width when dragging the west handle inward', () => {
    const next = resizeBox(origin, 'w', 30, 0, false, false)
    expect(next.x).toBe(30)
    expect(next.width).toBe(70)
    expect(next.y).toBe(0)
    expect(next.height).toBe(50)
  })

  it('keeps aspect ratio locked on a corner handle when requested', () => {
    const next = resizeBox(origin, 'se', 100, 0, true, false)
    // width doubles to 200; height must scale by the same factor (2x) to preserve the 100:50 ratio
    expect(next.width).toBe(200)
    expect(next.height).toBeCloseTo(100)
  })

  it('never shrinks a dimension below the minimum size', () => {
    const next = resizeBox(origin, 'e', -1000, 0, false, false)
    expect(next.width).toBeGreaterThanOrEqual(4)
  })

  it('resizes symmetrically around the center when fromCenter is set', () => {
    const next = resizeBox(origin, 'e', 20, 0, false, true)
    // growing by 20 on one side, mirrored on both sides => width +40, center unchanged
    expect(next.width).toBeCloseTo(140)
    const originalCenterX = origin.x + origin.width / 2
    const nextCenterX = next.x + next.width / 2
    expect(nextCenterX).toBeCloseTo(originalCenterX)
  })
})
