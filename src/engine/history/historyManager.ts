/**
 * Generic snapshot-based undo/redo stack.
 *
 * Callers take an explicit snapshot (`push`) immediately before starting a discrete, user-visible
 * mutation (finishing a shape, a drag, a style change, a delete). Continuous operations such as a
 * pointer drag call `push` once at drag-start, not on every intermediate move, which keeps undo
 * granularity meaningful and avoids the cost of snapshotting on every frame.
 */
export class HistoryManager<TSnapshot> {
  private undoStack: TSnapshot[] = []
  private redoStack: TSnapshot[] = []
  private readonly limit: number

  constructor(limit = 100) {
    this.limit = limit
  }

  push(snapshot: TSnapshot): void {
    this.undoStack.push(snapshot)
    if (this.undoStack.length > this.limit) this.undoStack.shift()
    this.redoStack = []
  }

  /** Remove the snapshot just pushed without applying it — use when an action turned out to be a no-op. */
  cancelLast(): void {
    this.undoStack.pop()
  }

  undo(current: TSnapshot): TSnapshot | null {
    const previous = this.undoStack.pop()
    if (previous === undefined) return null
    this.redoStack.push(current)
    return previous
  }

  redo(current: TSnapshot): TSnapshot | null {
    const next = this.redoStack.pop()
    if (next === undefined) return null
    this.undoStack.push(current)
    return next
  }

  get canUndo(): boolean {
    return this.undoStack.length > 0
  }

  get canRedo(): boolean {
    return this.redoStack.length > 0
  }

  clear(): void {
    this.undoStack = []
    this.redoStack = []
  }
}
