let measureCtx: CanvasRenderingContext2D | null = null

const getMeasureContext = (): CanvasRenderingContext2D => {
  if (!measureCtx) {
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('2D canvas context unavailable for text measurement')
    measureCtx = ctx
  }
  return measureCtx
}

export const measureTextLine = (text: string, fontSize: number, fontFamily: string): number => {
  const ctx = getMeasureContext()
  ctx.font = `${fontSize}px ${fontFamily}`
  return ctx.measureText(text || ' ').width
}

export interface TextMetricsResult {
  width: number
  height: number
  lines: string[]
}

export const measureText = (
  text: string,
  fontSize: number,
  fontFamily: string,
  lineHeight: number,
): TextMetricsResult => {
  const lines = text.length === 0 ? [''] : text.split('\n')
  const width = Math.max(1, ...lines.map((line) => measureTextLine(line, fontSize, fontFamily)))
  const height = Math.max(1, lines.length * fontSize * lineHeight)
  return { width, height, lines }
}

export const wrapTextToWidth = (
  text: string,
  fontSize: number,
  fontFamily: string,
  maxWidth: number,
): string[] => {
  const result: string[] = []
  for (const paragraph of text.split('\n')) {
    const words = paragraph.split(' ')
    let current = ''
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word
      if (measureTextLine(candidate, fontSize, fontFamily) > maxWidth && current) {
        result.push(current)
        current = word
      } else {
        current = candidate
      }
    }
    result.push(current)
  }
  return result
}
