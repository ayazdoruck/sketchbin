import { describe, expect, it } from 'vitest'
import { elementsIntersectRect, hitTestElement, hitTestElementFill } from '../hitTest'
import { createRectangle, DEFAULT_STYLE } from '../../elements/factory'

const makeLockedRect = () => {
  const el = createRectangle(0, 0, DEFAULT_STYLE)
  el.width = 100
  el.height = 100
  el.locked = true
  return el
}

describe('locked-element hit-testing', () => {
  it('hitTestElement skips a locked element by default', () => {
    const el = makeLockedRect()
    expect(hitTestElement({ x: 50, y: 50 }, el)).toBe(false)
  })

  it('hitTestElement finds a locked element when includeLocked is true (context-menu path)', () => {
    const el = makeLockedRect()
    expect(hitTestElement({ x: 50, y: 50 }, el, 4, true)).toBe(true)
  })

  it('hitTestElementFill skips a locked element by default and finds it with includeLocked', () => {
    const el = makeLockedRect()
    expect(hitTestElementFill({ x: 50, y: 50 }, el)).toBe(false)
    expect(hitTestElementFill({ x: 50, y: 50 }, el, true)).toBe(true)
  })

  it('an unlocked element is unaffected by the includeLocked flag', () => {
    const el = createRectangle(0, 0, DEFAULT_STYLE)
    el.width = 100
    el.height = 100
    expect(hitTestElement({ x: 50, y: 50 }, el)).toBe(true)
    expect(hitTestElement({ x: 50, y: 50 }, el, 4, true)).toBe(true)
  })

  it('elementsIntersectRect (marquee selection) excludes locked elements', () => {
    const locked = makeLockedRect()
    const unlocked = createRectangle(0, 0, DEFAULT_STYLE)
    unlocked.width = 100
    unlocked.height = 100
    const hits = elementsIntersectRect([locked, unlocked], { minX: -10, minY: -10, maxX: 200, maxY: 200 })
    expect(hits).toEqual([unlocked])
  })
})
