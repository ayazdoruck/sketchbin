import type { RoughCanvas } from 'roughjs/bin/canvas'
import type {
  DiamondElement,
  DrawElement,
  EllipseElement,
  FrameElement,
  ImageElement,
  LinearElement,
  Point,
  PolygonElement,
  RectangleElement,
  SketchElement,
  StarElement,
  TextElement,
  TriangleElement,
} from '../../types/elements'
import { elementCenter } from '../geometry/bounds'
import { polygonPoints, starPoints, trianglePoints } from '../geometry/polygonShapes'
import { buildCleanPath, fillHachure } from './sketchy'
import { filledHeadRoughOptions, roundedRectPath, shapeRoughOptions, strokeRoughOptions } from './roughOptions'

export const withElementTransform = (
  ctx: CanvasRenderingContext2D,
  el: SketchElement,
  draw: () => void,
) => {
  ctx.save()
  if (el.angle !== 0) {
    const c = elementCenter(el)
    ctx.translate(c.x, c.y)
    ctx.rotate(el.angle)
    ctx.translate(-c.x, -c.y)
  }
  ctx.globalAlpha = el.opacity / 100
  draw()
  ctx.restore()
}

const applyStrokeStyle = (ctx: CanvasRenderingContext2D, el: SketchElement) => {
  ctx.strokeStyle = el.strokeColor
  ctx.lineWidth = el.strokeWidth
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  if (el.strokeStyle === 'dashed') ctx.setLineDash([el.strokeWidth * 3, el.strokeWidth * 2.2])
  else if (el.strokeStyle === 'dotted') ctx.setLineDash([el.strokeWidth * 0.5, el.strokeWidth * 2])
  else ctx.setLineDash([])
}

const fillPath = (ctx: CanvasRenderingContext2D, el: SketchElement, bounds: { minX: number; minY: number; maxX: number; maxY: number }) => {
  if (el.backgroundColor === 'transparent') return
  if (el.fillStyle === 'solid') {
    ctx.fillStyle = el.backgroundColor
    ctx.fill()
  } else {
    fillHachure(ctx, bounds, el.backgroundColor, el.strokeWidth, el.fillStyle === 'cross-hatch')
  }
}

export const drawRectangle = (ctx: CanvasRenderingContext2D, el: RectangleElement, rc: RoughCanvas) => {
  withElementTransform(ctx, el, () => {
    const r = Math.min(el.width, el.height) * Math.min(0.5, el.roundness)
    if (el.roughness === 'clean') {
      const bounds = { minX: el.x, minY: el.y, maxX: el.x + el.width, maxY: el.y + el.height }
      ctx.beginPath()
      if (r > 1 && 'roundRect' in ctx) {
        ;(ctx as CanvasRenderingContext2D & { roundRect: (x: number, y: number, w: number, h: number, r: number) => void }).roundRect(
          el.x,
          el.y,
          el.width,
          el.height,
          r,
        )
      } else {
        ctx.rect(el.x, el.y, el.width, el.height)
      }
      fillPath(ctx, el, bounds)
      if (el.strokeColor !== 'transparent') {
        applyStrokeStyle(ctx, el)
        ctx.stroke()
      }
      return
    }
    const options = shapeRoughOptions(el)
    if (r > 1) rc.path(roundedRectPath(el.x, el.y, el.width, el.height, r), options)
    else rc.rectangle(el.x, el.y, el.width, el.height, options)
  })
}

/** Shared by every fixed-vertex polygon shape (diamond, triangle, star): build the vertex list,
 * then fill/stroke it cleanly or hand it to RoughJS for the sketchy pass. */
const drawPolygonShape = (
  ctx: CanvasRenderingContext2D,
  el: SketchElement,
  rc: RoughCanvas,
  poly: Point[],
) => {
  withElementTransform(ctx, el, () => {
    if (el.roughness === 'clean') {
      const bounds = { minX: el.x, minY: el.y, maxX: el.x + el.width, maxY: el.y + el.height }
      buildCleanPath(ctx, poly, true)
      fillPath(ctx, el, bounds)
      if (el.strokeColor !== 'transparent') {
        applyStrokeStyle(ctx, el)
        ctx.stroke()
      }
      return
    }
    rc.polygon(
      poly.map((p): [number, number] => [p.x, p.y]),
      shapeRoughOptions(el),
    )
  })
}

export const drawDiamond = (ctx: CanvasRenderingContext2D, el: DiamondElement, rc: RoughCanvas) => {
  const cx = el.x + el.width / 2
  const cy = el.y + el.height / 2
  drawPolygonShape(ctx, el, rc, [
    { x: cx, y: el.y },
    { x: el.x + el.width, y: cy },
    { x: cx, y: el.y + el.height },
    { x: el.x, y: cy },
  ])
}

export const drawTriangle = (ctx: CanvasRenderingContext2D, el: TriangleElement, rc: RoughCanvas) => {
  drawPolygonShape(ctx, el, rc, trianglePoints(el))
}

export const drawStar = (ctx: CanvasRenderingContext2D, el: StarElement, rc: RoughCanvas) => {
  drawPolygonShape(ctx, el, rc, starPoints(el))
}

export const drawPolygon = (ctx: CanvasRenderingContext2D, el: PolygonElement, rc: RoughCanvas) => {
  drawPolygonShape(ctx, el, rc, polygonPoints(el, el.sides))
}

/** Frames render as a plain crisp outline (never the hand-drawn RoughJS pass other shapes get —
 * they're an organizing container, not drawing content) with their name above the top-left corner,
 * matching the Figma/Excalidraw convention for frame name tags. */
export const drawFrameElement = (ctx: CanvasRenderingContext2D, el: FrameElement) => {
  withElementTransform(ctx, el, () => {
    applyStrokeStyle(ctx, el)
    ctx.strokeRect(el.x, el.y, el.width, el.height)

    const fontSize = 14
    ctx.font = `${fontSize}px Inter, system-ui, sans-serif`
    ctx.textBaseline = 'alphabetic'
    ctx.textAlign = 'left'
    ctx.fillStyle = el.strokeColor
    ctx.fillText(el.name, el.x, el.y - 6)
  })
}

export const drawEllipse = (ctx: CanvasRenderingContext2D, el: EllipseElement, rc: RoughCanvas) => {
  withElementTransform(ctx, el, () => {
    if (el.roughness === 'clean') {
      const bounds = { minX: el.x, minY: el.y, maxX: el.x + el.width, maxY: el.y + el.height }
      ctx.beginPath()
      ctx.ellipse(el.x + el.width / 2, el.y + el.height / 2, Math.max(el.width / 2, 0.1), Math.max(el.height / 2, 0.1), 0, 0, Math.PI * 2)
      fillPath(ctx, el, bounds)
      if (el.strokeColor !== 'transparent') {
        applyStrokeStyle(ctx, el)
        ctx.stroke()
      }
      return
    }
    rc.ellipse(el.x + el.width / 2, el.y + el.height / 2, Math.max(el.width, 0.1), Math.max(el.height, 0.1), shapeRoughOptions(el))
  })
}

const drawArrowhead = (
  ctx: CanvasRenderingContext2D,
  el: SketchElement,
  rc: RoughCanvas,
  tip: Point,
  from: Point,
  size: number,
  style: 'arrow' | 'triangle' | 'dot',
) => {
  const angle = Math.atan2(tip.y - from.y, tip.x - from.x)

  if (el.roughness === 'clean') {
    if (style === 'dot') {
      ctx.beginPath()
      ctx.arc(tip.x, tip.y, size * 0.4, 0, Math.PI * 2)
      ctx.fillStyle = el.strokeColor
      ctx.fill()
      return
    }
    const spread = Math.PI / 7
    const p1 = { x: tip.x - size * Math.cos(angle - spread), y: tip.y - size * Math.sin(angle - spread) }
    const p2 = { x: tip.x - size * Math.cos(angle + spread), y: tip.y - size * Math.sin(angle + spread) }
    ctx.beginPath()
    ctx.moveTo(p1.x, p1.y)
    ctx.lineTo(tip.x, tip.y)
    ctx.lineTo(p2.x, p2.y)
    if (style === 'triangle') {
      ctx.closePath()
      ctx.fillStyle = el.strokeColor
      ctx.fill()
    } else {
      ctx.stroke()
    }
    return
  }

  if (style === 'dot') {
    rc.circle(tip.x, tip.y, size * 0.8, filledHeadRoughOptions(el))
    return
  }
  const spread = Math.PI / 7
  const p1 = { x: tip.x - size * Math.cos(angle - spread), y: tip.y - size * Math.sin(angle - spread) }
  const p2 = { x: tip.x - size * Math.cos(angle + spread), y: tip.y - size * Math.sin(angle + spread) }
  if (style === 'triangle') {
    rc.polygon(
      [
        [p1.x, p1.y],
        [tip.x, tip.y],
        [p2.x, p2.y],
      ],
      filledHeadRoughOptions(el),
    )
  } else {
    rc.linearPath(
      [
        [p1.x, p1.y],
        [tip.x, tip.y],
        [p2.x, p2.y],
      ],
      strokeRoughOptions(el),
    )
  }
}

export const drawLinear = (ctx: CanvasRenderingContext2D, el: LinearElement, rc: RoughCanvas) => {
  withElementTransform(ctx, el, () => {
    const pts = el.points.map((p) => ({ x: el.x + p.x, y: el.y + p.y }))
    if (pts.length < 2) return

    if (el.roughness === 'clean') {
      applyStrokeStyle(ctx, el)
      ctx.beginPath()
      ctx.moveTo(pts[0].x, pts[0].y)
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y)
      ctx.stroke()
    } else {
      rc.linearPath(
        pts.map((p): [number, number] => [p.x, p.y]),
        strokeRoughOptions(el),
      )
    }

    const headSize = Math.max(10, el.strokeWidth * 5)
    if (el.endArrowhead !== 'none') drawArrowhead(ctx, el, rc, pts[pts.length - 1], pts[pts.length - 2], headSize, el.endArrowhead)
    if (el.startArrowhead !== 'none') drawArrowhead(ctx, el, rc, pts[0], pts[1], headSize, el.startArrowhead)
  })
}

export const drawFreehand = (ctx: CanvasRenderingContext2D, el: DrawElement) => {
  withElementTransform(ctx, el, () => {
    const pts = el.points.map((p) => ({ x: el.x + p.x, y: el.y + p.y }))
    if (pts.length === 0) return
    applyStrokeStyle(ctx, el)
    ctx.beginPath()
    if (pts.length === 1) {
      ctx.arc(pts[0].x, pts[0].y, el.strokeWidth / 2, 0, Math.PI * 2)
      ctx.fillStyle = el.strokeColor
      ctx.fill()
      return
    }
    ctx.moveTo(pts[0].x, pts[0].y)
    for (let i = 1; i < pts.length - 1; i++) {
      const mid = { x: (pts[i].x + pts[i + 1].x) / 2, y: (pts[i].y + pts[i + 1].y) / 2 }
      ctx.quadraticCurveTo(pts[i].x, pts[i].y, mid.x, mid.y)
    }
    ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y)
    ctx.stroke()
  })
}

export const drawTextElement = (ctx: CanvasRenderingContext2D, el: TextElement) => {
  withElementTransform(ctx, el, () => {
    ctx.fillStyle = el.strokeColor
    ctx.font = `${el.fontSize}px ${el.fontFamily}`
    ctx.textBaseline = 'top'
    ctx.textAlign = el.textAlign
    const lines = el.text.length === 0 ? [''] : el.text.split('\n')
    const lineHeightPx = el.fontSize * el.lineHeight
    const anchorX = el.textAlign === 'left' ? el.x : el.textAlign === 'right' ? el.x + el.width : el.x + el.width / 2
    lines.forEach((line, i) => {
      ctx.fillText(line, anchorX, el.y + i * lineHeightPx)
    })
  })
}

export const drawImageElement = (
  ctx: CanvasRenderingContext2D,
  el: ImageElement,
  image: HTMLImageElement | undefined,
) => {
  withElementTransform(ctx, el, () => {
    if (image) {
      ctx.drawImage(image, el.x, el.y, el.width, el.height)
    } else {
      ctx.strokeStyle = '#999'
      ctx.setLineDash([4, 4])
      ctx.strokeRect(el.x, el.y, el.width, el.height)
      ctx.setLineDash([])
    }
  })
}
