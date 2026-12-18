import type { ElementMap, SketchElement } from '../types/elements'
import { mergeBounds, rotatedElementBounds } from '../engine/geometry/bounds'
import { polygonPoints, starPoints, trianglePoints } from '../engine/geometry/polygonShapes'
import { renderScene } from '../engine/render/sceneRenderer'
import { loadFileBlob } from './db'

export const APP_FILE_VERSION = 1

export interface SketchbinFile {
  sketchbin: true
  version: number
  elements: SketchElement[]
  /** 'transparent' = theme default. Optional for backward compatibility with files exported before
   * this field existed. */
  canvasBackgroundColor?: string
  createdAt: number
}

export interface ParsedSketchbinFile {
  elements: SketchElement[]
  canvasBackgroundColor: string
}

export const downloadBlob = (blob: Blob, filename: string): void => {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export const sceneContentBounds = (elements: ElementMap, elementOrder: string[]) => {
  const list = elementOrder.map((id) => elements[id]).filter((e): e is SketchElement => Boolean(e))
  if (list.length === 0) return { minX: 0, minY: 0, maxX: 800, maxY: 600 }
  return mergeBounds(list.map((el) => rotatedElementBounds(el)))
}

export const exportToJson = (elements: ElementMap, elementOrder: string[], canvasBackgroundColor = 'transparent'): Blob => {
  const payload: SketchbinFile = {
    sketchbin: true,
    version: APP_FILE_VERSION,
    elements: elementOrder.map((id) => elements[id]).filter((e): e is SketchElement => Boolean(e)),
    canvasBackgroundColor,
    createdAt: Date.now(),
  }
  return new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
}

export const parseSketchbinJson = (text: string): ParsedSketchbinFile => {
  const data = JSON.parse(text) as Partial<SketchbinFile>
  if (!data.sketchbin || !Array.isArray(data.elements)) {
    throw new Error('This file is not a recognized Sketchbin drawing.')
  }
  return { elements: data.elements, canvasBackgroundColor: data.canvasBackgroundColor ?? 'transparent' }
}

const buildImageCache = async (elements: ElementMap): Promise<Map<string, HTMLImageElement>> => {
  const cache = new Map<string, HTMLImageElement>()
  const images = Object.values(elements).filter((e): e is Extract<SketchElement, { type: 'image' }> => e.type === 'image')
  await Promise.all(
    images.map(async (el) => {
      const stored = await loadFileBlob(el.fileId)
      if (!stored) return
      const url = URL.createObjectURL(stored.blob)
      await new Promise<void>((resolve) => {
        const img = new Image()
        img.onload = () => {
          cache.set(el.fileId, img)
          resolve()
        }
        img.onerror = () => resolve()
        img.src = url
      })
    }),
  )
  return cache
}

const PADDING = 24

/**
 * `backgroundColor`: a literal CSS color to paint behind the drawing, or the literal string
 * `'transparent'` for a genuinely transparent PNG (alpha channel, no fill at all). This happens to
 * be the exact same shape as the scene's own `canvasBackgroundColor` ('transparent' = the user
 * hasn't customized it, otherwise a literal color), so callers can pass that straight through with
 * no translation step — see `components/StatusBar/StatusBar.tsx#handleExportPng`.
 */
export const exportToPng = async (
  elements: ElementMap,
  elementOrder: string[],
  selectedIds: string[],
  backgroundColor: string,
  scale = 2,
): Promise<Blob> => {
  const idsToRender = selectedIds.length > 0 ? selectedIds : elementOrder
  const bounds = sceneContentBounds(elements, idsToRender)
  const width = Math.max(1, bounds.maxX - bounds.minX + PADDING * 2)
  const height = Math.max(1, bounds.maxY - bounds.minY + PADDING * 2)

  const canvas = document.createElement('canvas')
  canvas.style.width = `${width}px`
  canvas.style.height = `${height}px`
  canvas.width = width * scale
  canvas.height = height * scale
  Object.defineProperty(canvas, 'clientWidth', { value: width })
  Object.defineProperty(canvas, 'clientHeight', { value: height })

  const imageCache = await buildImageCache(elements)
  const filteredOrder = elementOrder.filter((id) => idsToRender.includes(id))

  renderScene(canvas, {
    elements,
    elementOrder: filteredOrder,
    selectedIds: [],
    viewport: { scrollX: -bounds.minX + PADDING, scrollY: -bounds.minY + PADDING, zoom: scale },
    theme: 'light',
    editingTextId: null,
    isGridVisible: false,
    imageCache,
    marquee: null,
    snapGuides: [],
    canvasBackgroundColor: backgroundColor === 'transparent' ? null : backgroundColor,
  })

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('PNG export failed.'))
    }, 'image/png')
  })
}

const escapeXml = (s: string): string =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c] as string)

const svgForElement = (el: SketchElement): string => {
  const opacity = el.opacity / 100
  const common = `opacity="${opacity}" stroke="${el.strokeColor}" stroke-width="${el.strokeWidth}" fill="${el.type === 'draw' ? 'none' : el.backgroundColor === 'transparent' ? 'none' : el.backgroundColor}"`
  const transform = el.angle !== 0 ? ` transform="rotate(${(el.angle * 180) / Math.PI} ${el.x + el.width / 2} ${el.y + el.height / 2})"` : ''

  switch (el.type) {
    case 'rectangle':
      return `<rect x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}" rx="${Math.min(el.width, el.height) * el.roundness}" ${common}${transform} />`
    case 'frame':
      return `<g${transform}><rect x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}" fill="none" stroke="${el.strokeColor}" stroke-width="${el.strokeWidth}" opacity="${opacity}" /><text x="${el.x}" y="${el.y - 6}" font-size="14" font-family="Inter, system-ui, sans-serif" fill="${el.strokeColor}" opacity="${opacity}">${escapeXml(el.name)}</text></g>`
    case 'ellipse':
      return `<ellipse cx="${el.x + el.width / 2}" cy="${el.y + el.height / 2}" rx="${el.width / 2}" ry="${el.height / 2}" ${common}${transform} />`
    case 'diamond': {
      const cx = el.x + el.width / 2
      const cy = el.y + el.height / 2
      return `<polygon points="${cx},${el.y} ${el.x + el.width},${cy} ${cx},${el.y + el.height} ${el.x},${cy}" ${common}${transform} />`
    }
    case 'triangle': {
      const points = trianglePoints(el).map((p) => `${p.x},${p.y}`).join(' ')
      return `<polygon points="${points}" ${common}${transform} />`
    }
    case 'star': {
      const points = starPoints(el).map((p) => `${p.x},${p.y}`).join(' ')
      return `<polygon points="${points}" ${common}${transform} />`
    }
    case 'polygon': {
      const points = polygonPoints(el, el.sides).map((p) => `${p.x},${p.y}`).join(' ')
      return `<polygon points="${points}" ${common}${transform} />`
    }
    case 'line':
    case 'arrow': {
      const points = el.points.map((p) => `${el.x + p.x},${el.y + p.y}`).join(' ')
      return `<polyline points="${points}" fill="none" stroke="${el.strokeColor}" stroke-width="${el.strokeWidth}" opacity="${opacity}"${transform} />`
    }
    case 'draw': {
      const points = el.points.map((p) => `${el.x + p.x},${el.y + p.y}`).join(' ')
      return `<polyline points="${points}" fill="none" stroke="${el.strokeColor}" stroke-width="${el.strokeWidth}" stroke-linecap="round" stroke-linejoin="round" opacity="${opacity}"${transform} />`
    }
    case 'text': {
      const lines = el.text.split('\n')
      const lineHeight = el.fontSize * el.lineHeight
      const anchor = el.textAlign === 'left' ? 'start' : el.textAlign === 'right' ? 'end' : 'middle'
      const anchorX = el.textAlign === 'left' ? el.x : el.textAlign === 'right' ? el.x + el.width : el.x + el.width / 2
      return lines
        .map(
          (line, i) =>
            `<text x="${anchorX}" y="${el.y + (i + 1) * lineHeight - lineHeight * 0.25}" font-size="${el.fontSize}" font-family="${escapeXml(el.fontFamily)}" fill="${el.strokeColor}" text-anchor="${anchor}" opacity="${opacity}">${escapeXml(line)}</text>`,
        )
        .join('\n')
    }
    case 'image':
      return `<rect x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}" fill="#cccccc" opacity="${opacity}" />`
  }
}

export const exportToSvg = (elements: ElementMap, elementOrder: string[], backgroundColor: string): Blob => {
  const bounds = sceneContentBounds(elements, elementOrder)
  const width = bounds.maxX - bounds.minX + PADDING * 2
  const height = bounds.maxY - bounds.minY + PADDING * 2
  const offsetX = PADDING - bounds.minX
  const offsetY = PADDING - bounds.minY

  const body = elementOrder
    .map((id) => elements[id])
    .filter((e): e is SketchElement => Boolean(e))
    .map(svgForElement)
    .join('\n  ')

  const bg = backgroundColor === 'transparent' ? '' : `<rect width="100%" height="100%" fill="${backgroundColor}" />`

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  ${bg}
  <g transform="translate(${offsetX} ${offsetY})">
  ${body}
  </g>
</svg>`
  return new Blob([svg], { type: 'image/svg+xml' })
}
