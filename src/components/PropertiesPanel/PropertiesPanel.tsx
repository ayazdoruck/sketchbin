import { useMemo } from 'react'
import { useSceneStore } from '../../state/sceneStore'
import { INK_FOR_THEME, useUiStore } from '../../state/uiStore'
import { usePresence } from '../../hooks/usePresence'
import type { StyleDefaults } from '../../engine/elements/factory'
import { duplicateElement, MAX_POLYGON_SIDES, MIN_POLYGON_SIDES } from '../../engine/elements/factory'
import { isShape, isLinear, type ArrowheadType, type FillStyle, type Roughness, type SketchElement, type StrokeStyle, type TextAlign } from '../../types/elements'
import { saveSelectionToLibraryInteractive } from '../../persistence/library'
import {
  BringForwardIcon,
  DuplicateIcon,
  GroupIcon,
  LibraryIcon,
  LockIcon,
  SendBackwardIcon,
  TrashIcon,
  UnlockIcon,
} from '../icons'
import styles from './PropertiesPanel.module.css'

const STROKE_COLORS_BY_THEME = {
  light: ['#211d14', '#b3261e', '#1a7431', '#1d4ed8', '#b45309', '#7c3aed'],
  dark: ['#f3efe6', '#ff8a80', '#63e6a3', '#7fb3ff', '#ffc078', '#c9a7ff'],
}
const BACKGROUND_COLORS = ['transparent', '#ffe3e3', '#d3f9d8', '#d0ebff', '#fff3bf', '#e5dbff']
const STROKE_WIDTHS: { value: number; label: string }[] = [
  { value: 1, label: 'Thin' },
  { value: 2, label: 'Medium' },
  { value: 4, label: 'Thick' },
]
const STROKE_STYLES: { value: StrokeStyle; label: string }[] = [
  { value: 'solid', label: 'Solid' },
  { value: 'dashed', label: 'Dashed' },
  { value: 'dotted', label: 'Dotted' },
]
const FILL_STYLES: { value: FillStyle; label: string }[] = [
  { value: 'hachure', label: 'Hachure' },
  { value: 'cross-hatch', label: 'Cross' },
  { value: 'solid', label: 'Solid' },
]
const ROUGHNESS: { value: Roughness; label: string }[] = [
  { value: 'clean', label: 'Clean' },
  { value: 'sketchy', label: 'Sketchy' },
]
const ARROWHEADS: { value: ArrowheadType; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'arrow', label: 'Arrow' },
  { value: 'triangle', label: 'Triangle' },
  { value: 'dot', label: 'Dot' },
]
const TEXT_ALIGNS: { value: TextAlign; label: string }[] = [
  { value: 'left', label: 'L' },
  { value: 'center', label: 'C' },
  { value: 'right', label: 'R' },
]

const CREATION_TOOL_TYPE: Record<string, SketchElement['type'] | null> = {
  selection: null,
  rectangle: 'rectangle',
  diamond: 'diamond',
  triangle: 'triangle',
  ellipse: 'ellipse',
  star: 'star',
  polygon: 'polygon',
  frame: 'frame',
  // A sticky note is created as a plain RectangleElement (see factory.ts#createStickyNote) —
  // the properties panel should treat it exactly like the Rectangle tool.
  'sticky-note': 'rectangle',
  line: 'line',
  arrow: 'arrow',
  draw: 'draw',
  text: 'text',
  image: 'image',
  pan: null,
  eraser: null,
}

const SHAPE_CREATION_TYPES: SketchElement['type'][] = ['rectangle', 'diamond', 'triangle', 'ellipse', 'star', 'polygon']

export const PropertiesPanel = () => {
  const activeTool = useUiStore((s) => s.activeTool)
  const style = useUiStore((s) => s.style)
  const updateStyle = useUiStore((s) => s.updateStyle)
  const polygonSides = useUiStore((s) => s.polygonSides)
  const setPolygonSides = useUiStore((s) => s.setPolygonSides)
  const theme = useUiStore((s) => s.theme)
  const strokeColors = STROKE_COLORS_BY_THEME[theme]

  const elements = useSceneStore((s) => s.elements)
  const selectedIds = useSceneStore((s) => s.selectedIds)
  const updateElements = useSceneStore((s) => s.updateElements)
  const beginHistoryEntry = useSceneStore((s) => s.beginHistoryEntry)
  const removeElements = useSceneStore((s) => s.removeElements)
  const addElements = useSceneStore((s) => s.addElements)
  const setSelectedIds = useSceneStore((s) => s.setSelectedIds)
  const bringForward = useSceneStore((s) => s.bringForward)
  const sendBackward = useSceneStore((s) => s.sendBackward)
  const bringToFront = useSceneStore((s) => s.bringToFront)
  const sendToBack = useSceneStore((s) => s.sendToBack)
  const groupSelected = useSceneStore((s) => s.groupSelected)
  const ungroupSelected = useSceneStore((s) => s.ungroupSelected)

  const selectedElements = useMemo(
    () => selectedIds.map((id) => elements[id]).filter((e): e is SketchElement => Boolean(e)),
    [elements, selectedIds],
  )
  const hasSelection = selectedElements.length > 0
  const creationType = CREATION_TOOL_TYPE[activeTool]
  const { shouldRender, isVisible } = usePresence(hasSelection || Boolean(creationType), 140)

  if (!shouldRender) return null

  const supportsBackground = hasSelection ? selectedElements.some(isShape) : creationType ? SHAPE_CREATION_TYPES.includes(creationType) : false
  const supportsStrokeDetails = hasSelection
    ? selectedElements.some((e) => e.type !== 'text' && e.type !== 'image')
    : creationType !== 'text' && creationType !== 'image'
  const supportsArrowhead = hasSelection ? selectedElements.some(isLinear) : creationType === 'line' || creationType === 'arrow'
  const supportsText = hasSelection ? selectedElements.some((e) => e.type === 'text') : creationType === 'text'
  const hasStroke = hasSelection ? selectedElements.some((e) => e.type !== 'image') : creationType !== 'image'
  const supportsPolygonSides = hasSelection ? selectedElements.some((e) => e.type === 'polygon') : creationType === 'polygon'
  const selectedPolygonSides = selectedElements.find((e): e is Extract<SketchElement, { type: 'polygon' }> => e.type === 'polygon')?.sides
  const selectedFrame =
    selectedElements.length === 1 && selectedElements[0].type === 'frame' ? (selectedElements[0] as Extract<SketchElement, { type: 'frame' }>) : null

  const applyStyle = (patch: Partial<StyleDefaults>) => {
    updateStyle(patch)
    if (hasSelection) {
      beginHistoryEntry()
      updateElements(selectedElements.map((el) => ({ id: el.id, patch: patch as Partial<SketchElement> })))
    }
  }

  const applySides = (sides: number) => {
    setPolygonSides(sides)
    const polygons = selectedElements.filter((e) => e.type === 'polygon')
    if (polygons.length > 0) {
      updateElements(polygons.map((el) => ({ id: el.id, patch: { sides } as Partial<SketchElement> })))
    }
  }

  const handleDuplicate = () => {
    beginHistoryEntry()
    const copies = selectedElements.map((el) => duplicateElement(el))
    addElements(copies)
    setSelectedIds(copies.map((c) => c.id))
  }

  const handleDelete = () => {
    beginHistoryEntry()
    removeElements(selectedIds)
  }

  const allSelectedLocked = hasSelection && selectedElements.every((el) => el.locked)
  const handleToggleLock = () => {
    beginHistoryEntry()
    updateElements(selectedElements.map((el) => ({ id: el.id, patch: { locked: !allSelectedLocked } })))
    // A newly-locked element can no longer be hit-tested by a plain click (see hitTest.ts), so
    // keep it selected here rather than leaving a selection the user can no longer click back onto.
  }

  return (
    <div className={styles.panel} data-visible={isVisible}>
      {selectedFrame && (
        <section className={styles.section}>
          <span className={styles.label}>Name</span>
          <input
            type="text"
            className={styles.textInput}
            value={selectedFrame.name}
            onFocus={beginHistoryEntry}
            onChange={(e) => updateElements([{ id: selectedFrame.id, patch: { name: e.target.value } }])}
          />
        </section>
      )}

      {hasStroke && (
        <section className={styles.section}>
          <span className={styles.label}>Stroke</span>
          <div className={styles.swatchRow}>
            {strokeColors.map((color) => (
              <button
                key={color}
                type="button"
                className={styles.swatch}
                style={{ background: color }}
                data-active={style.strokeColor === color}
                title={color}
                onClick={() => applyStyle({ strokeColor: color })}
              />
            ))}
            <input
              type="color"
              className={styles.colorInput}
              value={style.strokeColor.startsWith('#') ? style.strokeColor : INK_FOR_THEME[theme]}
              onChange={(e) => applyStyle({ strokeColor: e.target.value })}
              title="Custom stroke color"
            />
          </div>
        </section>
      )}

      {supportsBackground && (
        <section className={styles.section}>
          <span className={styles.label}>Background</span>
          <div className={styles.swatchRow}>
            {BACKGROUND_COLORS.map((color) => (
              <button
                key={color}
                type="button"
                className={`${styles.swatch} ${color === 'transparent' ? styles.swatchTransparent : ''}`}
                style={color === 'transparent' ? undefined : { background: color }}
                data-active={style.backgroundColor === color}
                title={color}
                onClick={() => applyStyle({ backgroundColor: color })}
              />
            ))}
            <input
              type="color"
              className={styles.colorInput}
              value={style.backgroundColor.startsWith('#') ? style.backgroundColor : '#ffffff'}
              onChange={(e) => applyStyle({ backgroundColor: e.target.value })}
              title="Custom background color"
            />
          </div>
        </section>
      )}

      {supportsBackground && (
        <section className={styles.section}>
          <span className={styles.label}>Fill style</span>
          <div className={styles.segmented}>
            {FILL_STYLES.map((f) => (
              <button
                key={f.value}
                type="button"
                className={styles.segmentButton}
                data-active={style.fillStyle === f.value}
                onClick={() => applyStyle({ fillStyle: f.value })}
              >
                {f.label}
              </button>
            ))}
          </div>
        </section>
      )}

      {supportsPolygonSides && (
        <section className={styles.section}>
          <span className={styles.label}>Sides</span>
          <div className={styles.rangeRow}>
            <input
              type="range"
              className={styles.range}
              min={MIN_POLYGON_SIDES}
              max={MAX_POLYGON_SIDES}
              step={1}
              value={selectedPolygonSides ?? polygonSides}
              onPointerDown={() => hasSelection && beginHistoryEntry()}
              onChange={(e) => applySides(Number(e.target.value))}
            />
            <span className={styles.rangeValue}>{selectedPolygonSides ?? polygonSides}</span>
          </div>
        </section>
      )}

      {supportsStrokeDetails && (
        <>
          <section className={styles.section}>
            <span className={styles.label}>Stroke width</span>
            <div className={styles.segmented}>
              {STROKE_WIDTHS.map((w) => (
                <button
                  key={w.value}
                  type="button"
                  className={styles.segmentButton}
                  data-active={style.strokeWidth === w.value}
                  title={w.label}
                  onClick={() => applyStyle({ strokeWidth: w.value })}
                >
                  <span className={styles.strokeWidthDot} style={{ width: w.value * 2 + 4, height: w.value * 2 + 4 }} />
                </button>
              ))}
            </div>
          </section>

          <section className={styles.section}>
            <span className={styles.label}>Stroke style</span>
            <div className={styles.segmented}>
              {STROKE_STYLES.map((s) => (
                <button
                  key={s.value}
                  type="button"
                  className={styles.segmentButton}
                  data-active={style.strokeStyle === s.value}
                  onClick={() => applyStyle({ strokeStyle: s.value })}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </section>

          <section className={styles.section}>
            <span className={styles.label}>Sketch style</span>
            <div className={styles.segmented}>
              {ROUGHNESS.map((r) => (
                <button
                  key={r.value}
                  type="button"
                  className={styles.segmentButton}
                  data-active={style.roughness === r.value}
                  onClick={() => applyStyle({ roughness: r.value })}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </section>
        </>
      )}

      {supportsArrowhead && (
        <>
          <section className={styles.section}>
            <span className={styles.label}>Arrowhead start</span>
            <div className={styles.segmented}>
              {ARROWHEADS.map((a) => (
                <button
                  key={a.value}
                  type="button"
                  className={styles.segmentButton}
                  data-active={
                    hasSelection ? selectedElements.some((el) => isLinear(el) && el.startArrowhead === a.value) : style.startArrowhead === a.value
                  }
                  onClick={() => applyStyle({ startArrowhead: a.value })}
                >
                  {a.label}
                </button>
              ))}
            </div>
          </section>
          <section className={styles.section}>
            <span className={styles.label}>Arrowhead end</span>
            <div className={styles.segmented}>
              {ARROWHEADS.map((a) => (
                <button
                  key={a.value}
                  type="button"
                  className={styles.segmentButton}
                  data-active={
                    hasSelection ? selectedElements.some((el) => isLinear(el) && el.endArrowhead === a.value) : style.endArrowhead === a.value
                  }
                  onClick={() => applyStyle({ endArrowhead: a.value })}
                >
                  {a.label}
                </button>
              ))}
            </div>
          </section>
        </>
      )}

      {supportsText && (
        <>
          <section className={styles.section}>
            <span className={styles.label}>Font size</span>
            <div className={styles.segmented}>
              {[16, 20, 28, 36].map((size) => (
                <button
                  key={size}
                  type="button"
                  className={styles.segmentButton}
                  data-active={style.fontSize === size}
                  onClick={() => applyStyle({ fontSize: size })}
                >
                  {size}
                </button>
              ))}
            </div>
          </section>
          <section className={styles.section}>
            <span className={styles.label}>Text align</span>
            <div className={styles.segmented}>
              {TEXT_ALIGNS.map((a) => (
                <button
                  key={a.value}
                  type="button"
                  className={styles.segmentButton}
                  data-active={style.textAlign === a.value}
                  onClick={() => applyStyle({ textAlign: a.value })}
                >
                  {a.label}
                </button>
              ))}
            </div>
          </section>
        </>
      )}

      <section className={styles.section}>
        <span className={styles.label}>Opacity</span>
        <div className={styles.rangeRow}>
          <input
            type="range"
            className={styles.range}
            min={0}
            max={100}
            step={10}
            value={style.opacity}
            onPointerDown={() => hasSelection && beginHistoryEntry()}
            onChange={(e) => {
              const opacity = Number(e.target.value)
              updateStyle({ opacity })
              if (hasSelection) updateElements(selectedElements.map((el) => ({ id: el.id, patch: { opacity } })))
            }}
          />
          <span className={styles.rangeValue}>{style.opacity}%</span>
        </div>
      </section>

      {hasSelection && (
        <>
          <div className={styles.divider} />
          <section className={styles.section}>
            <span className={styles.label}>Layer</span>
            <div className={styles.actionGrid}>
              <button type="button" className={styles.actionButton} title="Bring forward" onClick={() => bringForward(selectedIds)}>
                <BringForwardIcon />
              </button>
              <button type="button" className={styles.actionButton} title="Send backward" onClick={() => sendBackward(selectedIds)}>
                <SendBackwardIcon />
              </button>
              <button type="button" className={styles.actionButton} title="Bring to front" onClick={() => bringToFront(selectedIds)}>
                ⤒
              </button>
              <button type="button" className={styles.actionButton} title="Send to back" onClick={() => sendToBack(selectedIds)}>
                ⤓
              </button>
            </div>
          </section>

          <section className={styles.section}>
            <span className={styles.label}>Actions</span>
            <div className={styles.actionGrid}>
              {selectedIds.length > 1 && (
                <button type="button" className={styles.actionButton} title="Group" onClick={groupSelected}>
                  <GroupIcon />
                </button>
              )}
              {selectedElements.some((e) => e.groupIds.length > 0) && (
                <button type="button" className={styles.actionButton} title="Ungroup" onClick={ungroupSelected}>
                  <GroupIcon />
                </button>
              )}
              <button type="button" className={styles.actionButton} title="Duplicate (Ctrl+D)" onClick={handleDuplicate}>
                <DuplicateIcon />
              </button>
              <button type="button" className={styles.actionButton} title="Save to library" onClick={() => void saveSelectionToLibraryInteractive(selectedElements)}>
                <LibraryIcon />
              </button>
              <button
                type="button"
                className={styles.actionButton}
                title={allSelectedLocked ? 'Unlock' : 'Lock'}
                onClick={handleToggleLock}
              >
                {allSelectedLocked ? <UnlockIcon /> : <LockIcon />}
              </button>
              {!allSelectedLocked && (
                <button type="button" className={`${styles.actionButton} ${styles.danger}`} title="Delete" onClick={handleDelete}>
                  <TrashIcon />
                </button>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  )
}
