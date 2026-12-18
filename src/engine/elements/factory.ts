import type {
  ArrowheadType,
  BaseElement,
  DrawElement,
  EllipseElement,
  DiamondElement,
  FillStyle,
  FrameElement,
  ImageElement,
  LinearElement,
  Point,
  PolygonElement,
  RectangleElement,
  Roughness,
  SketchElement,
  StarElement,
  StrokeStyle,
  TextAlign,
  TextElement,
  TriangleElement,
  VerticalAlign,
} from '../../types/elements'

export interface StyleDefaults {
  strokeColor: string
  backgroundColor: string
  fillStyle: FillStyle
  strokeWidth: number
  strokeStyle: StrokeStyle
  roughness: Roughness
  opacity: number
  fontSize: number
  fontFamily: string
  textAlign: TextAlign
  /** Defaults for the *next* arrow drawn with the Arrow tool. The Line tool never uses these — a
   * line is, by definition, arrowhead-free — so there is deliberately no "line defaults" equivalent. */
  startArrowhead: ArrowheadType
  endArrowhead: ArrowheadType
}

export const DEFAULT_STYLE: StyleDefaults = {
  strokeColor: '#1e1e2e',
  backgroundColor: 'transparent',
  fillStyle: 'hachure',
  strokeWidth: 2,
  strokeStyle: 'solid',
  roughness: 'sketchy',
  opacity: 100,
  fontSize: 20,
  fontFamily: 'Inter, system-ui, sans-serif',
  textAlign: 'left',
  startArrowhead: 'none',
  endArrowhead: 'arrow',
}

export const generateId = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`

const base = (type: SketchElement['type'], x: number, y: number, style: StyleDefaults): BaseElement => ({
  id: generateId(),
  type,
  x,
  y,
  width: 0,
  height: 0,
  angle: 0,
  strokeColor: style.strokeColor,
  backgroundColor: style.backgroundColor,
  fillStyle: style.fillStyle,
  strokeWidth: style.strokeWidth,
  strokeStyle: style.strokeStyle,
  roughness: style.roughness,
  opacity: style.opacity,
  seed: Math.floor(Math.random() * 2 ** 31),
  groupIds: [],
  version: 1,
  locked: false,
  frameId: null,
})

export const createRectangle = (x: number, y: number, style: StyleDefaults): RectangleElement => ({
  ...base('rectangle', x, y, style),
  type: 'rectangle',
  roundness: 0.08,
})

export const createEllipse = (x: number, y: number, style: StyleDefaults): EllipseElement => ({
  ...base('ellipse', x, y, style),
  type: 'ellipse',
})

export const createDiamond = (x: number, y: number, style: StyleDefaults): DiamondElement => ({
  ...base('diamond', x, y, style),
  type: 'diamond',
})

export const createTriangle = (x: number, y: number, style: StyleDefaults): TriangleElement => ({
  ...base('triangle', x, y, style),
  type: 'triangle',
})

export const MIN_POLYGON_SIDES = 3
export const MAX_POLYGON_SIDES = 12
export const DEFAULT_POLYGON_SIDES = 6

export const createPolygon = (x: number, y: number, style: StyleDefaults, sides: number): PolygonElement => ({
  ...base('polygon', x, y, style),
  type: 'polygon',
  sides: Math.min(MAX_POLYGON_SIDES, Math.max(MIN_POLYGON_SIDES, Math.round(sides))),
})

export const createFrame = (x: number, y: number, style: StyleDefaults, name: string): FrameElement => ({
  ...base('frame', x, y, style),
  type: 'frame',
  name,
  backgroundColor: 'transparent',
})

export const createStar = (x: number, y: number, style: StyleDefaults): StarElement => ({
  ...base('star', x, y, style),
  type: 'star',
})

/** A sticky note is an ordinary, fully-editable RectangleElement — it only differs from the
 * Rectangle tool in the preset it's created with (a flat colored note look), not in data shape. The
 * preset is deliberately fixed rather than derived from the current drawing style, so the tool always
 * produces the same recognizable "note" regardless of what the user was last drawing with. */
export const createStickyNote = (x: number, y: number): RectangleElement => ({
  ...base('rectangle', x, y, { ...DEFAULT_STYLE, strokeColor: 'transparent' }),
  type: 'rectangle',
  roundness: 0.1,
  backgroundColor: '#fff3bf',
  fillStyle: 'solid',
  roughness: 'clean',
})

export const createLinear = (type: 'line' | 'arrow', x: number, y: number, style: StyleDefaults): LinearElement => ({
  ...base(type, x, y, style),
  type,
  points: [
    { x: 0, y: 0 },
    { x: 0, y: 0 },
  ],
  // A Line is arrowhead-free by definition; an Arrow picks up whatever the user last configured
  // in the properties panel (persisted on uiStore.style, defaulting to an end-only arrowhead).
  startArrowhead: type === 'arrow' ? style.startArrowhead : 'none',
  endArrowhead: type === 'arrow' ? style.endArrowhead : 'none',
  startBinding: null,
  endBinding: null,
})

export const createDraw = (x: number, y: number, style: StyleDefaults): DrawElement => ({
  ...base('draw', x, y, style),
  type: 'draw',
  points: [{ x: 0, y: 0 }],
  backgroundColor: 'transparent',
})

export const createText = (
  x: number,
  y: number,
  style: StyleDefaults,
  text = '',
  containerId: string | null = null,
): TextElement => ({
  ...base('text', x, y, style),
  type: 'text',
  text,
  fontSize: style.fontSize,
  fontFamily: style.fontFamily,
  textAlign: style.textAlign,
  verticalAlign: 'middle' as VerticalAlign,
  containerId,
  lineHeight: 1.25,
  backgroundColor: 'transparent',
})

export const createImage = (
  x: number,
  y: number,
  width: number,
  height: number,
  fileId: string,
  style: StyleDefaults,
): ImageElement => ({
  ...base('image', x, y, style),
  type: 'image',
  width,
  height,
  fileId,
  naturalWidth: width,
  naturalHeight: height,
  backgroundColor: 'transparent',
  strokeColor: 'transparent',
})

export const duplicateElement = (el: SketchElement, offset: Point = { x: 10, y: 10 }): SketchElement => ({
  ...el,
  id: generateId(),
  x: el.x + offset.x,
  y: el.y + offset.y,
  version: 1,
  groupIds: [],
})
