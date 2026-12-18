/**
 * Core data model for every object that can live on the Sketchbin canvas.
 *
 * Design notes:
 * - All geometry is stored in *scene space* (unaffected by zoom/scroll).
 * - `x`/`y` is always the top-left corner of the element's unrotated bounding box.
 * - Rotation is stored separately (`angle`, radians) and applied around the box center at render/hit-test time.
 * - Line/arrow/draw elements store `points` relative to (x, y) so the bounding box stays easy to recompute.
 */

export type ElementType =
  | 'rectangle'
  | 'ellipse'
  | 'diamond'
  | 'triangle'
  | 'star'
  | 'polygon'
  | 'frame'
  | 'line'
  | 'arrow'
  | 'draw'
  | 'text'
  | 'image'

export type StrokeStyle = 'solid' | 'dashed' | 'dotted'
export type FillStyle = 'hachure' | 'cross-hatch' | 'solid'
export type Roughness = 'clean' | 'sketchy'
export type ArrowheadType = 'none' | 'arrow' | 'triangle' | 'dot'
export type TextAlign = 'left' | 'center' | 'right'
export type VerticalAlign = 'top' | 'middle' | 'bottom'

export interface Point {
  x: number
  y: number
}

/** Shared visual + transform properties for every element on the scene. */
export interface BaseElement {
  id: string
  type: ElementType
  x: number
  y: number
  width: number
  height: number
  angle: number
  strokeColor: string
  backgroundColor: string
  fillStyle: FillStyle
  strokeWidth: number
  strokeStyle: StrokeStyle
  roughness: Roughness
  opacity: number
  /** Deterministic seed for the sketchy-stroke jitter so a given element always renders the same way. */
  seed: number
  groupIds: string[]
  /** Monotonically increasing version, bumped on every mutation. Used to short-circuit redraws. */
  version: number
  locked: boolean
  /** The frame (see `FrameElement`) this element is a member of, or `null`. Membership is only
   * ever assigned at frame-creation time (existing elements fully inside the new frame's bounds) —
   * there is no continuous "drag an element in/out of a frame to join/leave it" behavior in this
   * version; see technical-decisions.md. */
  frameId: string | null
}

export interface RectangleElement extends BaseElement {
  type: 'rectangle'
  /** Corner radius as a fraction of min(width, height) / 2, 0 = sharp corners. */
  roundness: number
}

export interface EllipseElement extends BaseElement {
  type: 'ellipse'
}

export interface DiamondElement extends BaseElement {
  type: 'diamond'
}

export interface TriangleElement extends BaseElement {
  type: 'triangle'
}

/** A classic 5-point star inscribed in the bounding box. The point count/inner-radius ratio are
 * fixed (not user-adjustable) — a deliberate scope decision, see technical-decisions.md. */
export interface StarElement extends BaseElement {
  type: 'star'
}

/** A regular N-sided polygon inscribed in the bounding box, first vertex at the top (same
 * convention as Triangle/Star). `sides` is user-adjustable (3-12) via the properties panel, unlike
 * Star's fixed point count — see technical-decisions.md. */
export interface PolygonElement extends BaseElement {
  type: 'polygon'
  sides: number
}

/** A visual grouping container — a thin outline with a name label above its top-left corner, no
 * fill. Elements become its children by being fully inside its bounds at the moment the frame is
 * drawn (see `frameId` on `BaseElement`); moving the frame moves its children with it. */
export interface FrameElement extends BaseElement {
  type: 'frame'
  name: string
}

export interface PointBinding {
  elementId: string
  /** Focus point on the bound element, normalized 0..1 in each axis of its bounding box. */
  focus: Point
  gap: number
}

export interface LinearElement extends BaseElement {
  type: 'line' | 'arrow'
  points: Point[]
  startArrowhead: ArrowheadType
  endArrowhead: ArrowheadType
  startBinding: PointBinding | null
  endBinding: PointBinding | null
}

export interface DrawElement extends BaseElement {
  type: 'draw'
  points: Point[]
}

export interface TextElement extends BaseElement {
  type: 'text'
  text: string
  fontSize: number
  fontFamily: string
  textAlign: TextAlign
  verticalAlign: VerticalAlign
  /** When set, this text is a bound label centered inside its container shape. */
  containerId: string | null
  lineHeight: number
}

export interface ImageElement extends BaseElement {
  type: 'image'
  fileId: string
  naturalWidth: number
  naturalHeight: number
}

export type SketchElement =
  | RectangleElement
  | EllipseElement
  | DiamondElement
  | TriangleElement
  | StarElement
  | PolygonElement
  | FrameElement
  | LinearElement
  | DrawElement
  | TextElement
  | ImageElement

export type ElementMap = Record<string, SketchElement>

export const isLinear = (el: SketchElement): el is LinearElement =>
  el.type === 'line' || el.type === 'arrow'

export const isShape = (
  el: SketchElement,
): el is RectangleElement | EllipseElement | DiamondElement | TriangleElement | StarElement | PolygonElement =>
  el.type === 'rectangle' ||
  el.type === 'ellipse' ||
  el.type === 'diamond' ||
  el.type === 'triangle' ||
  el.type === 'star' ||
  el.type === 'polygon'

export const canBindText = (el: SketchElement): boolean => isShape(el)

export const canHaveBackground = (el: SketchElement): boolean => isShape(el)
