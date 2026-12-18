import rough from 'roughjs'
import type { RoughCanvas } from 'roughjs/bin/canvas'
import type { ElementMap, SketchElement } from '../../types/elements'
import type { Viewport } from '../../state/uiStore'
import { elementCenter, mergeBounds, rotatedElementBounds } from '../geometry/bounds'
import { getHandlePositions } from '../geometry/hitTest'
import type { SnapGuide } from '../geometry/snapping'
import {
  drawDiamond,
  drawEllipse,
  drawFrameElement,
  drawFreehand,
  drawImageElement,
  drawLinear,
  drawPolygon,
  drawRectangle,
  drawStar,
  drawTextElement,
  drawTriangle,
} from './shapeRenderers'

export const ROTATION_HANDLE_OFFSET = 30
export const HANDLE_SIZE = 8

export interface RenderOptions {
  elements: ElementMap
  elementOrder: string[]
  selectedIds: string[]
  viewport: Viewport
  theme: 'light' | 'dark'
  editingTextId: string | null
  isGridVisible: boolean
  imageCache: Map<string, HTMLImageElement>
  /** In-progress rubber-band selection rectangle, in scene coordinates. */
  marquee: { x: number; y: number; width: number; height: number } | null
  /** Alignment guide lines to draw while dragging a selection — see `engine/geometry/snapping.ts`. */
  snapGuides: SnapGuide[]
  /**
   * `'transparent'` = use the theme's default canvas color (the live editing canvas always wants an
   * opaque, readable surface, so this is what `CanvasStage` passes). A literal CSS color paints
   * exactly that. `null` means *genuinely* paint nothing — used only by PNG export when the user
   * hasn't customized the canvas background, so the exported image stays transparent (see
   * `persistence/exportImport.ts#exportToPng`); a customized background exports as that literal
   * color instead, via the same 'transparent' | literal-color shape passed straight through.
   */
  canvasBackgroundColor: string | null
}

const COLORS = {
  light: { background: '#fbf8f3', grid: '#ece6da', selection: '#0f766e', handle: '#ffffff', snapGuide: '#ff3d9a' },
  dark: { background: '#1a1816', grid: '#2b2824', selection: '#5eead4', handle: '#242220', snapGuide: '#ff6fb5' },
}

const drawGrid = (ctx: CanvasRenderingContext2D, width: number, height: number, vp: Viewport, color: string) => {
  const size = 20 * vp.zoom
  if (size < 6) return
  const offsetX = (vp.scrollX * vp.zoom) % size
  const offsetY = (vp.scrollY * vp.zoom) % size
  ctx.strokeStyle = color
  ctx.lineWidth = 1
  ctx.beginPath()
  for (let x = offsetX; x < width; x += size) {
    ctx.moveTo(x, 0)
    ctx.lineTo(x, height)
  }
  for (let y = offsetY; y < height; y += size) {
    ctx.moveTo(0, y)
    ctx.lineTo(width, y)
  }
  ctx.stroke()
}

const drawOneElement = (ctx: CanvasRenderingContext2D, el: SketchElement, imageCache: Map<string, HTMLImageElement>, rc: RoughCanvas) => {
  switch (el.type) {
    case 'rectangle':
      return drawRectangle(ctx, el, rc)
    case 'ellipse':
      return drawEllipse(ctx, el, rc)
    case 'diamond':
      return drawDiamond(ctx, el, rc)
    case 'triangle':
      return drawTriangle(ctx, el, rc)
    case 'star':
      return drawStar(ctx, el, rc)
    case 'polygon':
      return drawPolygon(ctx, el, rc)
    case 'line':
    case 'arrow':
      return drawLinear(ctx, el, rc)
    case 'draw':
      return drawFreehand(ctx, el)
    case 'text':
      return drawTextElement(ctx, el)
    case 'image':
      return drawImageElement(ctx, el, imageCache.get(el.fileId))
  }
}

const drawSelectionOverlay = (
  ctx: CanvasRenderingContext2D,
  elements: SketchElement[],
  color: string,
  handleColor: string,
  zoom: number,
) => {
  if (elements.length === 0) return
  const singleRotatable = elements.length === 1
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = 1.5 / zoom

  for (const el of elements) {
    const b = rotatedElementBounds(el)
    if (elements.length > 1) {
      ctx.setLineDash([4 / zoom, 3 / zoom])
      ctx.strokeRect(b.minX - 2, b.minY - 2, b.maxX - b.minX + 4, b.maxY - b.minY + 4)
      ctx.setLineDash([])
    }
  }

  const merged = mergeBounds(elements.map((el) => rotatedElementBounds(el)))
  const angle = singleRotatable ? elements[0].angle : 0
  const center = singleRotatable ? elementCenter(elements[0]) : elementCenter({ x: merged.minX, y: merged.minY, width: merged.maxX - merged.minX, height: merged.maxY - merged.minY } as SketchElement)

  ctx.save()
  if (singleRotatable && angle !== 0) {
    ctx.translate(center.x, center.y)
    ctx.rotate(angle)
    ctx.translate(-center.x, -center.y)
  }
  const bounds = singleRotatable
    ? { minX: elements[0].x, minY: elements[0].y, maxX: elements[0].x + elements[0].width, maxY: elements[0].y + elements[0].height }
    : merged

  ctx.strokeStyle = color
  ctx.lineWidth = 1.5 / zoom
  ctx.strokeRect(bounds.minX, bounds.minY, bounds.maxX - bounds.minX, bounds.maxY - bounds.minY)

  const handleRadius = HANDLE_SIZE / 2 / zoom
  const rotationOffset = ROTATION_HANDLE_OFFSET / zoom
  const handles = getHandlePositions(bounds, rotationOffset)

  ctx.moveTo((bounds.minX + bounds.maxX) / 2, bounds.minY)
  ctx.beginPath()
  ctx.moveTo((bounds.minX + bounds.maxX) / 2, bounds.minY)
  ctx.lineTo((bounds.minX + bounds.maxX) / 2, bounds.minY - rotationOffset)
  ctx.stroke()

  for (const h of handles) {
    ctx.beginPath()
    ctx.fillStyle = handleColor
    ctx.strokeStyle = color
    ctx.lineWidth = 1.5 / zoom
    if (h.handle === 'rotation') {
      ctx.arc(h.position.x, h.position.y, handleRadius, 0, Math.PI * 2)
    } else {
      ctx.rect(h.position.x - handleRadius, h.position.y - handleRadius, handleRadius * 2, handleRadius * 2)
    }
    ctx.fill()
    ctx.stroke()
  }
  ctx.restore()
  ctx.restore()
}

export const renderScene = (canvas: HTMLCanvasElement, opts: RenderOptions) => {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const dpr = window.devicePixelRatio || 1
  const width = canvas.clientWidth
  const height = canvas.clientHeight
  if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
    canvas.width = width * dpr
    canvas.height = height * dpr
  }
  const palette = COLORS[opts.theme]

  ctx.save()
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  if (opts.canvasBackgroundColor === null) {
    ctx.clearRect(0, 0, width, height)
  } else {
    ctx.fillStyle = opts.canvasBackgroundColor === 'transparent' ? palette.background : opts.canvasBackgroundColor
    ctx.fillRect(0, 0, width, height)
  }

  if (opts.isGridVisible) drawGrid(ctx, width, height, opts.viewport, palette.grid)

  ctx.translate(opts.viewport.scrollX * opts.viewport.zoom, opts.viewport.scrollY * opts.viewport.zoom)
  ctx.scale(opts.viewport.zoom, opts.viewport.zoom)

  const rc = rough.canvas(canvas)
  // Frames always render behind every other element, regardless of their position in
  // elementOrder — they're containers, not content, and a member drawn "under" its own frame would
  // look broken. `ToolController#topHitAt` mirrors this same behind-everything rule for hit-testing.
  for (const id of opts.elementOrder) {
    const el = opts.elements[id]
    if (el?.type === 'frame') drawFrameElement(ctx, el)
  }
  for (const id of opts.elementOrder) {
    const el = opts.elements[id]
    if (!el || el.id === opts.editingTextId || el.type === 'frame') continue
    drawOneElement(ctx, el, opts.imageCache, rc)
  }

  const selected = opts.selectedIds.map((id) => opts.elements[id]).filter((e): e is SketchElement => Boolean(e))
  drawSelectionOverlay(ctx, selected, palette.selection, palette.handle, opts.viewport.zoom)

  if (opts.marquee) {
    ctx.save()
    ctx.strokeStyle = palette.selection
    ctx.fillStyle = palette.selection
    ctx.globalAlpha = 0.08
    ctx.fillRect(opts.marquee.x, opts.marquee.y, opts.marquee.width, opts.marquee.height)
    ctx.globalAlpha = 1
    ctx.lineWidth = 1 / opts.viewport.zoom
    ctx.strokeRect(opts.marquee.x, opts.marquee.y, opts.marquee.width, opts.marquee.height)
    ctx.restore()
  }

  if (opts.snapGuides.length > 0) {
    ctx.save()
    ctx.strokeStyle = palette.snapGuide
    ctx.lineWidth = 1 / opts.viewport.zoom
    ctx.setLineDash([4 / opts.viewport.zoom, 3 / opts.viewport.zoom])
    for (const guide of opts.snapGuides) {
      ctx.beginPath()
      if (guide.orientation === 'vertical') {
        ctx.moveTo(guide.position, guide.start)
        ctx.lineTo(guide.position, guide.end)
      } else {
        ctx.moveTo(guide.start, guide.position)
        ctx.lineTo(guide.end, guide.position)
      }
      ctx.stroke()
    }
    ctx.restore()
  }

  ctx.restore()
}
