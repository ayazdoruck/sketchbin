/**
 * Clean (non-sketchy) shape path helpers. The hand-drawn "sketchy" style itself is produced by
 * RoughJS (see `roughOptions.ts`/`shapeRenderers.ts`) — these two helpers remain in use for
 * `roughness: 'clean'` elements, which deliberately bypass RoughJS for a crisp, non-wobbly look.
 */
import type { Point } from '../../types/elements'

/** Build (but do not stroke/fill) a closed polygon path. */
export const buildCleanPath = (ctx: CanvasRenderingContext2D, points: Point[], closed: boolean) => {
  ctx.beginPath()
  ctx.moveTo(points[0].x, points[0].y)
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y)
  if (closed) ctx.closePath()
}

/** Draw a hachure (diagonal line) or cross-hatch fill clipped to the current path. Call after buildCleanPath. */
export const fillHachure = (
  ctx: CanvasRenderingContext2D,
  bounds: { minX: number; minY: number; maxX: number; maxY: number },
  color: string,
  strokeWidth: number,
  crossHatch: boolean,
) => {
  ctx.save()
  ctx.clip()
  ctx.strokeStyle = color
  ctx.lineWidth = Math.max(1, strokeWidth * 0.7)
  const spacing = Math.max(5, strokeWidth * 4)
  const diag = Math.hypot(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY)
  const cx = (bounds.minX + bounds.maxX) / 2
  const cy = (bounds.minY + bounds.maxY) / 2

  const drawLines = (angle: number) => {
    const dx = Math.cos(angle)
    const dy = Math.sin(angle)
    const steps = Math.ceil(diag / spacing)
    for (let i = -steps; i <= steps; i++) {
      const offset = i * spacing
      const px = cx - dy * offset
      const py = cy + dx * offset
      ctx.beginPath()
      ctx.moveTo(px - dx * diag, py - dy * diag)
      ctx.lineTo(px + dx * diag, py + dy * diag)
      ctx.stroke()
    }
  }

  drawLines(Math.PI / 4)
  if (crossHatch) drawLines(-Math.PI / 4)
  ctx.restore()
}
