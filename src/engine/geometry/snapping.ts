import type { Bounds } from './bounds'

/** On-screen pixels a candidate must be within to snap, independent of zoom — the caller converts
 * this to scene units by dividing by zoom (the same pattern hit-test tolerance already uses). */
export const SNAP_THRESHOLD_PX = 6

export interface SnapGuide {
  orientation: 'vertical' | 'horizontal'
  /** Scene x (vertical guide) or y (horizontal guide) the line sits at. */
  position: number
  /** Extent of the drawn line, perpendicular to `position` (y-range for vertical, x-range for horizontal). */
  start: number
  end: number
}

export interface SnapResult {
  dx: number
  dy: number
  guides: SnapGuide[]
}

interface AxisCandidate {
  /** Coordinate to compare (x for the vertical axis, y for the horizontal axis). */
  value: number
  /** Perpendicular extent of the source box, for drawing the guide line's length. */
  start: number
  end: number
}

const verticalCandidates = (b: Bounds): AxisCandidate[] => [
  { value: b.minX, start: b.minY, end: b.maxY },
  { value: (b.minX + b.maxX) / 2, start: b.minY, end: b.maxY },
  { value: b.maxX, start: b.minY, end: b.maxY },
]

const horizontalCandidates = (b: Bounds): AxisCandidate[] => [
  { value: b.minY, start: b.minX, end: b.maxX },
  { value: (b.minY + b.maxY) / 2, start: b.minX, end: b.maxX },
  { value: b.maxY, start: b.minX, end: b.maxX },
]

interface Match {
  /** The coordinate the dragged selection would snap to (an `other` element's candidate value). */
  position: number
  distance: number
  /** Amount to add to dx (vertical match) or dy (horizontal match) to make the snap exact. */
  delta: number
  start: number
  end: number
}

const collectMatches = (draggedCandidates: AxisCandidate[], others: Bounds[], candidatesOf: (b: Bounds) => AxisCandidate[], threshold: number): Match[] => {
  const matches: Match[] = []
  for (const other of others) {
    for (const oc of candidatesOf(other)) {
      for (const dc of draggedCandidates) {
        const distance = Math.abs(oc.value - dc.value)
        if (distance > threshold) continue
        matches.push({ position: oc.value, distance, delta: oc.value - dc.value, start: Math.min(oc.start, dc.start), end: Math.max(oc.end, dc.end) })
      }
    }
  }
  return matches
}

const bestOf = (matches: Match[]): Match | null => (matches.length === 0 ? null : matches.reduce((a, b) => (b.distance < a.distance ? b : a)))

/**
 * Compares the dragged selection's bounding box (already shifted by the drag's tentative dx/dy)
 * against every other element's bounding box, on 9 candidate points each (min/center/max per axis —
 * the classic Illustrator/Sketch/Figma "smart guide" set). Returns a small correction to snap the
 * drag onto the closest match within `thresholdScene` on each axis independently, plus every guide
 * line that matches the winning position on that axis (there can be more than one, e.g. three
 * elements sharing a left edge all draw their own guide line at that same x).
 *
 * Both axes resolve independently — a horizontal alignment doesn't prevent a vertical one in the
 * same drag, matching how every other smart-guide implementation behaves.
 */
export const computeSnap = (draggedBounds: Bounds, otherBounds: Bounds[], thresholdScene: number): SnapResult => {
  const vMatches = collectMatches(verticalCandidates(draggedBounds), otherBounds, verticalCandidates, thresholdScene)
  const hMatches = collectMatches(horizontalCandidates(draggedBounds), otherBounds, horizontalCandidates, thresholdScene)

  const bestV = bestOf(vMatches)
  const bestH = bestOf(hMatches)

  const guides: SnapGuide[] = []
  if (bestV) {
    for (const m of vMatches) {
      if (Math.abs(m.position - bestV.position) < 1e-6) guides.push({ orientation: 'vertical', position: m.position, start: m.start, end: m.end })
    }
  }
  if (bestH) {
    for (const m of hMatches) {
      if (Math.abs(m.position - bestH.position) < 1e-6) guides.push({ orientation: 'horizontal', position: m.position, start: m.start, end: m.end })
    }
  }

  return { dx: bestV?.delta ?? 0, dy: bestH?.delta ?? 0, guides }
}

export const snapThresholdScene = (zoom: number): number => SNAP_THRESHOLD_PX / zoom
