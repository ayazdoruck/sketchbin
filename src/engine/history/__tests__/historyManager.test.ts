import { describe, expect, it } from 'vitest'
import { HistoryManager } from '../historyManager'

describe('HistoryManager', () => {
  it('undoes back to the previously pushed snapshot', () => {
    const history = new HistoryManager<{ value: number }>()
    history.push({ value: 1 })
    const previous = history.undo({ value: 2 })
    expect(previous).toEqual({ value: 1 })
  })

  it('redoes back to the state that was undone', () => {
    const history = new HistoryManager<{ value: number }>()
    history.push({ value: 1 })
    const afterUndo = history.undo({ value: 2 })!
    const afterRedo = history.redo(afterUndo)
    expect(afterRedo).toEqual({ value: 2 })
  })

  it('clears the redo stack once a new snapshot is pushed', () => {
    const history = new HistoryManager<{ value: number }>()
    history.push({ value: 1 })
    history.undo({ value: 2 })
    history.push({ value: 3 })
    expect(history.canRedo).toBe(false)
  })

  it('cancelLast removes the most recent snapshot without altering current state', () => {
    const history = new HistoryManager<{ value: number }>()
    history.push({ value: 1 })
    history.cancelLast()
    expect(history.canUndo).toBe(false)
  })

  it('returns null and changes nothing when undo is called on an empty stack', () => {
    const history = new HistoryManager<{ value: number }>()
    expect(history.undo({ value: 1 })).toBeNull()
    expect(history.canRedo).toBe(false)
  })

  it('evicts the oldest entry once the configured limit is exceeded', () => {
    const history = new HistoryManager<{ value: number }>(2)
    history.push({ value: 1 })
    history.push({ value: 2 })
    history.push({ value: 3 })
    // Only the last 2 pushes are retained, so two undos reach the floor.
    const first = history.undo({ value: 4 })
    const second = history.undo(first!)
    expect(second).toEqual({ value: 2 })
    expect(history.canUndo).toBe(false)
  })
})
