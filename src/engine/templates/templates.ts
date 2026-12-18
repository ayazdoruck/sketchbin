import type { SketchElement } from '../../types/elements'
import { createDiamond, createEllipse, createLinear, createRectangle, createStickyNote, createText, DEFAULT_STYLE, type StyleDefaults } from '../elements/factory'
import { normalizeRelativePoints } from '../geometry/bounds'

export interface Template {
  id: string
  label: string
  description: string
  /** Builds a fresh set of elements (fresh ids every call — see each factory's `generateId()`)
   * positioned relative to `(0, 0)`; the caller offsets them to wherever the template is inserted. */
  build: (ink: string) => SketchElement[]
}

const baseStyle = (ink: string): StyleDefaults => ({ ...DEFAULT_STYLE, strokeColor: ink })

const box = (style: StyleDefaults, x: number, y: number, w: number, h: number, background: string, roundness = 0.08): SketchElement => {
  const el = createRectangle(x, y, { ...style, backgroundColor: background, fillStyle: 'solid', roughness: 'clean' })
  el.width = w
  el.height = h
  el.roundness = roundness
  return el
}

const diamondBox = (style: StyleDefaults, x: number, y: number, w: number, h: number, background: string): SketchElement => {
  const el = createDiamond(x, y, { ...style, backgroundColor: background, fillStyle: 'solid', roughness: 'clean' })
  el.width = w
  el.height = h
  return el
}

/** Dark ink, deliberately independent of the current theme — most `label()` calls below sit on top
 * of a light pastel box or sticky note, so they need to stay dark-on-light regardless of whether the
 * *canvas* is in light or dark theme. A label sitting directly on the canvas (an arrow caption, a
 * lane header with no filled background) passes `style.strokeColor` explicitly instead, since *that*
 * needs to track the theme the normal way shape outlines and arrows do. */
const LABEL_INK = '#211d14'

const label = (style: StyleDefaults, text: string, x: number, y: number, w: number, h: number, fontSize = 16, color = LABEL_INK): SketchElement => {
  const el = createText(x, y, { ...style, strokeColor: color, fontSize, textAlign: 'center' }, text)
  el.width = w
  el.height = h
  el.verticalAlign = 'middle'
  return el
}

const arrow = (style: StyleDefaults, x1: number, y1: number, x2: number, y2: number): SketchElement => {
  const el = createLinear('arrow', x1, y1, style)
  const normalized = normalizeRelativePoints([
    { x: x1, y: y1 },
    { x: x2, y: y2 },
  ])
  return { ...el, ...normalized }
}

const flowchart: Template = {
  id: 'flowchart',
  label: 'Flowchart starter',
  description: 'Start → decision → two branches, ready to relabel.',
  build: (ink) => {
    const s = baseStyle(ink)
    return [
      box(s, 170, 0, 140, 56, '#d3f9d8'),
      label(s, 'Start', 170, 0, 140, 56),
      arrow(s, 240, 56, 240, 112),
      diamondBox(s, 150, 112, 180, 100, '#d0ebff'),
      label(s, 'Decision?', 150, 112, 180, 100),
      arrow(s, 165, 190, 40, 260),
      arrow(s, 315, 190, 440, 260),
      label(s, 'No', 60, 220, 60, 24, 13, s.strokeColor),
      label(s, 'Yes', 370, 220, 60, 24, 13, s.strokeColor),
      box(s, -30, 260, 140, 56, '#ffe3e3'),
      label(s, 'Option A', -30, 260, 140, 56),
      box(s, 370, 260, 140, 56, '#fff3bf'),
      label(s, 'Option B', 370, 260, 140, 56),
    ]
  },
}

const mindMap: Template = {
  id: 'mind-map',
  label: 'Mind map',
  description: 'A central topic with four branches around it.',
  build: (ink) => {
    const s = baseStyle(ink)
    const topicEl = createEllipse(140, 150, { ...s, backgroundColor: '#e5dbff', fillStyle: 'solid', roughness: 'clean' })
    topicEl.width = 160
    topicEl.height = 80
    const topicLabel = label(s, 'Topic', 140, 150, 160, 80)

    const branch = (x: number, y: number, w: number, h: number, text: string, fromX: number, fromY: number, toX: number, toY: number, background: string) => [
      box(s, x, y, w, h, background),
      label(s, text, x, y, w, h, 14),
      arrow(s, fromX, fromY, toX, toY),
    ]

    return [
      topicEl,
      topicLabel,
      ...branch(0, -20, 130, 50, 'Idea 1', 180, 150, 90, 10, '#d0ebff'),
      ...branch(330, -20, 130, 50, 'Idea 2', 260, 150, 370, 10, '#ffe3e3'),
      ...branch(0, 300, 130, 50, 'Idea 3', 180, 230, 90, 320, '#fff3bf'),
      ...branch(330, 300, 130, 50, 'Idea 4', 260, 230, 370, 320, '#d3f9d8'),
    ]
  },
}

const kanban: Template = {
  id: 'kanban',
  label: 'Kanban board',
  description: 'Three lanes with a few starter cards.',
  build: (ink) => {
    const s = baseStyle(ink)
    const lane = (x: number, title: string) => [
      box(s, x, 40, 220, 460, 'transparent', 0.03),
      label(s, title, x, 4, 220, 28, 18, s.strokeColor),
    ]
    const card = (x: number, y: number, text: string) => {
      const sticky = createStickyNote(x, y)
      sticky.width = 190
      sticky.height = 70
      const cardLabel = createText(x, y, { ...s, fontSize: 14, textAlign: 'center' }, text)
      cardLabel.width = 190
      cardLabel.height = 70
      cardLabel.verticalAlign = 'middle'
      cardLabel.strokeColor = '#211d14'
      return [sticky, cardLabel]
    }
    return [
      ...lane(0, 'To Do'),
      ...lane(240, 'In Progress'),
      ...lane(480, 'Done'),
      ...card(15, 70, 'Task 1'),
      ...card(15, 160, 'Task 2'),
      ...card(255, 70, 'Task 3'),
    ]
  },
}

export const TEMPLATES: Template[] = [flowchart, mindMap, kanban]
