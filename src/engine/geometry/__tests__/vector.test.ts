import { describe, expect, it } from 'vitest'
import { createSeededRandom, distance, distanceToSegment, rotatePoint } from '../vector'

describe('rotatePoint', () => {
  it('leaves a point unchanged when the angle is zero', () => {
    expect(rotatePoint({ x: 5, y: 7 }, { x: 0, y: 0 }, 0)).toEqual({ x: 5, y: 7 })
  })

  it('rotates a point 90 degrees around the origin', () => {
    const result = rotatePoint({ x: 10, y: 0 }, { x: 0, y: 0 }, Math.PI / 2)
    expect(result.x).toBeCloseTo(0)
    expect(result.y).toBeCloseTo(10)
  })

  it('is its own inverse when rotated back by the negative angle', () => {
    const center = { x: 3, y: -2 }
    const original = { x: 12, y: 8 }
    const rotated = rotatePoint(original, center, 0.7)
    const back = rotatePoint(rotated, center, -0.7)
    expect(back.x).toBeCloseTo(original.x)
    expect(back.y).toBeCloseTo(original.y)
  })
})

describe('distanceToSegment', () => {
  it('returns 0 for a point on the segment', () => {
    expect(distanceToSegment({ x: 5, y: 0 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toBeCloseTo(0)
  })

  it('returns perpendicular distance for a point off the segment', () => {
    expect(distanceToSegment({ x: 5, y: 4 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toBeCloseTo(4)
  })

  it('clamps to the nearest endpoint beyond the segment', () => {
    expect(distanceToSegment({ x: 20, y: 0 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toBeCloseTo(10)
  })

  it('degenerates to point distance when the segment has zero length', () => {
    expect(distanceToSegment({ x: 3, y: 4 }, { x: 0, y: 0 }, { x: 0, y: 0 })).toBeCloseTo(distance({ x: 3, y: 4 }, { x: 0, y: 0 }))
  })
})

describe('createSeededRandom', () => {
  it('is deterministic for the same seed', () => {
    const a = createSeededRandom(42)
    const b = createSeededRandom(42)
    const seqA = [a(), a(), a()]
    const seqB = [b(), b(), b()]
    expect(seqA).toEqual(seqB)
  })

  it('produces values within [0, 1)', () => {
    const rand = createSeededRandom(1337)
    for (let i = 0; i < 50; i++) {
      const value = rand()
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThan(1)
    }
  })
})
