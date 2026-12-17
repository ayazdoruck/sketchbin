import { useEffect, useLayoutEffect, useRef } from 'react'
import { useSceneStore } from '../../state/sceneStore'
import { useUiStore } from '../../state/uiStore'
import { measureText } from '../../engine/elements/text'
import { sceneToScreen } from '../../engine/geometry/viewport'
import type { TextElement } from '../../types/elements'
import styles from './CanvasStage.module.css'

export const TextEditorOverlay = () => {
  const editingTextId = useSceneStore((s) => s.editingTextId)
  const elements = useSceneStore((s) => s.elements)
  const updateElement = useSceneStore((s) => s.updateElement)
  const removeElements = useSceneStore((s) => s.removeElements)
  const cancelHistoryEntry = useSceneStore((s) => s.cancelHistoryEntry)
  const setEditingTextId = useSceneStore((s) => s.setEditingTextId)
  const viewport = useUiStore((s) => s.viewport)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const initialTextRef = useRef<string>('')

  const el = editingTextId ? (elements[editingTextId] as TextElement | undefined) : undefined

  useEffect(() => {
    if (el) {
      initialTextRef.current = el.text
      requestAnimationFrame(() => {
        textareaRef.current?.focus()
        textareaRef.current?.select()
      })
    }
  }, [editingTextId]) // eslint-disable-line react-hooks/exhaustive-deps

  const finishEditing = (commit: boolean) => {
    const current = useSceneStore.getState().elements[editingTextId ?? ''] as TextElement | undefined
    setEditingTextId(null)
    if (!current) return
    const trimmed = current.text.trim()
    if (!commit || trimmed.length === 0) {
      removeElements([current.id])
      cancelHistoryEntry()
    }
  }

  useLayoutEffect(() => {
    if (!el || !textareaRef.current) return
    const metrics = measureText(el.text, el.fontSize, el.fontFamily, el.lineHeight)
    const width = Math.max(40, metrics.width + 4)
    const height = Math.max(el.fontSize * el.lineHeight, metrics.height)
    if (Math.abs(width - el.width) > 1 || Math.abs(height - el.height) > 1) {
      updateElement(el.id, { width, height })
    }
  }, [el?.text, el?.fontSize, el?.fontFamily]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!el) return null

  const topLeft = sceneToScreen({ x: el.x, y: el.y }, viewport)

  return (
    <textarea
      ref={textareaRef}
      className={styles.textEditor}
      value={el.text}
      style={{
        left: topLeft.x,
        top: topLeft.y,
        width: el.width * viewport.zoom + 4,
        height: el.height * viewport.zoom + 4,
        fontSize: el.fontSize * viewport.zoom,
        fontFamily: el.fontFamily,
        lineHeight: el.lineHeight,
        color: el.strokeColor,
        textAlign: el.textAlign,
      }}
      onChange={(e) => updateElement(el.id, { text: e.target.value })}
      onBlur={() => finishEditing(true)}
      onKeyDown={(e) => {
        e.stopPropagation()
        if (e.key === 'Escape') {
          e.preventDefault()
          updateElement(el.id, { text: initialTextRef.current })
          finishEditing(initialTextRef.current.trim().length > 0)
        } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
          e.preventDefault()
          textareaRef.current?.blur()
        }
      }}
    />
  )
}
