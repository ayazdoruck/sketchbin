import type {
  ArrowheadType,
  BaseElement,
  DrawElement,
  EllipseElement,
  DiamondElement,
  FillStyle,
  ImageElement,
  LinearElement,
  Point,
  RectangleElement,
  Roughness,
  SketchElement,
  StrokeStyle,
  TextAlign,
  TextElement,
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

export const createLinear = (
  type: 'line' | 'arrow',
  x: number,
  y: number,
  style: StyleDefaults,
  startArrowhead: ArrowheadType = 'none',
  endArrowhead: ArrowheadType = type === 'arrow' ? 'arrow' : 'none',
): LinearElement => ({
  ...base(type, x, y, style),
  type,
  points: [
    { x: 0, y: 0 },
    { x: 0, y: 0 },
  ],
  startArrowhead,
  endArrowhead,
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
