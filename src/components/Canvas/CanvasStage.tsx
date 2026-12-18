import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSceneStore } from '../../state/sceneStore'
import { useUiStore } from '../../state/uiStore'
import { ToolController, type Marquee } from '../../engine/tools/toolController'
import { renderScene } from '../../engine/render/sceneRenderer'
import type { SnapGuide } from '../../engine/geometry/snapping'
import { screenToScene, zoomAtPoint } from '../../engine/geometry/viewport'
import { setCanvasSize } from '../../state/canvasSize'
import { loadFileBlob } from '../../persistence/db'
import { pickAndStoreImage } from '../../persistence/imageImport'
import { createImage } from '../../engine/elements/factory'
import type { Point } from '../../types/elements'
import { TextEditorOverlay } from './TextEditorOverlay'
import { Rulers } from './Rulers'
import styles from './CanvasStage.module.css'

const isEditableTarget = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement && (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT' || target.isContentEditable)

export const CanvasStage = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const controllerRef = useRef<ToolController>(new ToolController())
  const [marquee, setMarquee] = useState<Marquee | null>(null)
  const [snapGuides, setSnapGuides] = useState<SnapGuide[]>([])
  const imageCache = useMemo(() => new Map<string, HTMLImageElement>(), [])
  const [imageTick, setImageTick] = useState(0)
  const [isSpacePanning, setIsSpacePanning] = useState(false)
  const [cursor, setCursor] = useState('default')
  const [showCoords, setShowCoords] = useState(false)
  const coordRef = useRef<HTMLSpanElement>(null)
  const [canvasSize, setCanvasSizeState] = useState({ width: 0, height: 0 })

  const elements = useSceneStore((s) => s.elements)
  const elementOrder = useSceneStore((s) => s.elementOrder)
  const selectedIds = useSceneStore((s) => s.selectedIds)
  const editingTextId = useSceneStore((s) => s.editingTextId)
  const canvasBackgroundColor = useSceneStore((s) => s.canvasBackgroundColor)
  const version = useSceneStore((s) => s.version)

  const viewport = useUiStore((s) => s.viewport)
  const theme = useUiStore((s) => s.theme)
  const isGridVisible = useUiStore((s) => s.isGridVisible)
  const isRulersVisible = useUiStore((s) => s.isRulersVisible)
  const activeTool = useUiStore((s) => s.activeTool)
  const toolLocked = useUiStore((s) => s.toolLocked)
  const setActiveTool = useUiStore((s) => s.setActiveTool)
  const setContextMenu = useUiStore((s) => s.setContextMenu)
  const style = useUiStore((s) => s.style)

  const marqueeRef = useRef<Marquee | null>(null)
  useEffect(() => {
    marqueeRef.current = marquee
  }, [marquee])

  const snapGuidesRef = useRef<SnapGuide[]>([])
  useEffect(() => {
    snapGuidesRef.current = snapGuides
  }, [snapGuides])

  useEffect(() => {
    controllerRef.current.onMarqueeChange = setMarquee
    controllerRef.current.onSnapGuidesChange = setSnapGuides
  }, [])

  /**
   * Reads scene/UI state fresh via `.getState()` rather than from React props, so it's always
   * correct no matter which effect calls it — in particular, the resize-observer effect below only
   * sets up its listener once (deps: `[]`); without this, its closure would freeze on whatever
   * elements/viewport existed at mount and repaint *stale* content on every future window resize.
   */
  const draw = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const scene = useSceneStore.getState()
    const ui = useUiStore.getState()
    renderScene(canvas, {
      elements: scene.elements,
      elementOrder: scene.elementOrder,
      selectedIds: scene.selectedIds,
      viewport: ui.viewport,
      theme: ui.theme,
      editingTextId: scene.editingTextId,
      isGridVisible: ui.isGridVisible,
      imageCache,
      marquee: marqueeRef.current,
      snapGuides: snapGuidesRef.current,
      canvasBackgroundColor: scene.canvasBackgroundColor,
    })
  }, [imageCache])

  // Load bitmap data for any image elements that are not yet cached.
  useEffect(() => {
    let cancelled = false
    const imageEls = elementOrder.map((id) => elements[id]).filter((e) => e?.type === 'image')
    ;(async () => {
      for (const el of imageEls) {
        if (!el || el.type !== 'image' || imageCache.has(el.fileId)) continue
        const stored = await loadFileBlob(el.fileId)
        if (!stored || cancelled) continue
        const url = URL.createObjectURL(stored.blob)
        const img = new Image()
        img.onload = () => {
          imageCache.set(el.fileId, img)
          if (!cancelled) setImageTick((t) => t + 1)
        }
        img.src = url
      }
    })()
    return () => {
      cancelled = true
    }
  }, [elements, elementOrder, imageCache])

  // Main draw effect — re-render the canvas whenever anything visually relevant changes.
  useEffect(() => {
    draw()
  }, [elements, elementOrder, selectedIds, viewport, theme, editingTextId, isGridVisible, marquee, snapGuides, imageTick, version, canvasBackgroundColor, draw])

  // Redraw on container resize.
  useEffect(() => {
    const canvas = canvasRef.current
    const container = containerRef.current
    if (!canvas || !container) return
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (entry) {
        setCanvasSize(entry.contentRect.width, entry.contentRect.height)
        setCanvasSizeState({ width: entry.contentRect.width, height: entry.contentRect.height })
      }
      draw()
    })
    observer.observe(container)
    setCanvasSize(container.clientWidth, container.clientHeight)
    setCanvasSizeState({ width: container.clientWidth, height: container.clientHeight })
    return () => observer.disconnect()
  }, [draw])

  // Spacebar-held temporary pan.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !isEditableTarget(e.target) && !e.repeat) {
        setIsSpacePanning(true)
      }
    }
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setIsSpacePanning(false)
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
    }
  }, [])

  const toScenePoint = (e: { clientX: number; clientY: number }): Point => {
    const rect = canvasRef.current!.getBoundingClientRect()
    return screenToScene({ x: e.clientX - rect.left, y: e.clientY - rect.top }, viewport)
  }

  const handleImageToolClick = async (point: Point) => {
    const result = await pickAndStoreImage()
    if (!result) {
      if (!toolLocked) setActiveTool('selection')
      return
    }
    const maxDim = 420
    const scale = Math.min(1, maxDim / Math.max(result.naturalWidth, result.naturalHeight))
    const width = result.naturalWidth * scale
    const height = result.naturalHeight * scale
    const scene = useSceneStore.getState()
    scene.beginHistoryEntry()
    const el = createImage(point.x - width / 2, point.y - height / 2, width, height, result.fileId, style)
    scene.addElement(el)
    scene.setSelectedIds([el.id])
    if (!toolLocked) setActiveTool('selection')
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button === 2) return
    setContextMenu(null)
    const scenePoint = toScenePoint(e)

    if (activeTool === 'image' && e.button === 0) {
      void handleImageToolClick(scenePoint)
      return
    }

    canvasRef.current?.setPointerCapture(e.pointerId)
    const forceTool = isSpacePanning || e.button === 1 ? 'pan' : undefined
    controllerRef.current.pointerDown({ scenePoint, shiftKey: e.shiftKey, altKey: e.altKey }, forceTool)
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const scenePoint = toScenePoint(e)
    controllerRef.current.pointerMove({ scenePoint, shiftKey: e.shiftKey, altKey: e.altKey })

    // Written directly to the DOM (not React state) — this fires on every pointer move, and a
    // small text node is far cheaper to update imperatively than to re-render React for.
    if (coordRef.current) coordRef.current.textContent = `${Math.round(scenePoint.x)}, ${Math.round(scenePoint.y)}`

    if (isSpacePanning) {
      setCursor('grabbing')
      return
    }
    if (activeTool === 'selection') {
      const hint = controllerRef.current.getCursorHint(scenePoint)
      setCursor(hint ?? 'default')
    } else if (activeTool === 'pan') {
      setCursor('grab')
    } else if (activeTool === 'eraser') {
      setCursor('cell')
    } else if (activeTool === 'text') {
      setCursor('text')
    } else {
      setCursor('crosshair')
    }
  }

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const scenePoint = toScenePoint(e)
    controllerRef.current.pointerUp({ scenePoint, shiftKey: e.shiftKey, altKey: e.altKey })
    if (canvasRef.current?.hasPointerCapture(e.pointerId)) canvasRef.current.releasePointerCapture(e.pointerId)
  }

  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (activeTool !== 'selection') return
    controllerRef.current.doubleClick({ scenePoint: toScenePoint(e), shiftKey: e.shiftKey, altKey: e.altKey })
  }

  const handleContextMenu = (e: React.MouseEvent<HTMLCanvasElement>) => {
    e.preventDefault()
    if (activeTool !== 'selection') return
    const scenePoint = toScenePoint(e)
    const scene = useSceneStore.getState()
    const hit = controllerRef.current.hitTestForCursor(scenePoint, true)
    if (hit && !scene.selectedIds.includes(hit.id)) scene.setSelectedIds([hit.id])
    else if (!hit) scene.clearSelection()
    setContextMenu({ x: e.clientX, y: e.clientY })
  }

  // React attaches onWheel as a passive listener, which silently ignores preventDefault() — wheel/zoom
  // needs a real non-passive native listener so Ctrl+wheel doesn't also trigger the browser's own zoom.
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const onWheelNative = (e: WheelEvent) => {
      e.preventDefault()
      const currentViewport = useUiStore.getState().viewport
      if (e.ctrlKey || e.metaKey) {
        const rect = canvas.getBoundingClientRect()
        const pivot = { x: e.clientX - rect.left, y: e.clientY - rect.top }
        const factor = Math.exp(-e.deltaY * 0.0015)
        useUiStore.getState().setViewport(zoomAtPoint(currentViewport, currentViewport.zoom * factor, pivot))
      } else {
        useUiStore.getState().setViewport({
          scrollX: currentViewport.scrollX - e.deltaX / currentViewport.zoom,
          scrollY: currentViewport.scrollY - e.deltaY / currentViewport.zoom,
        })
      }
    }
    canvas.addEventListener('wheel', onWheelNative, { passive: false })
    return () => canvas.removeEventListener('wheel', onWheelNative)
  }, [])

  return (
    <div className={styles.stage} data-rulers={isRulersVisible}>
      {isRulersVisible && <Rulers width={canvasSize.width} height={canvasSize.height} viewport={viewport} theme={theme} />}
      <div ref={containerRef} className={styles.canvasArea}>
        <canvas
          ref={canvasRef}
          className={styles.canvas}
          style={{ cursor }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerEnter={() => setShowCoords(true)}
          onPointerLeave={() => setShowCoords(false)}
          onDoubleClick={handleDoubleClick}
          onContextMenu={handleContextMenu}
          role="img"
          aria-label="Drawing canvas"
        />
        <TextEditorOverlay />
        {showCoords && (
          <div className={styles.coordReadout} aria-hidden="true">
            <span ref={coordRef}>0, 0</span>
          </div>
        )}
      </div>
    </div>
  )
}
