import type { ReactElement } from 'react'
import { useUiStore, type ToolType } from '../../state/uiStore'
import {
  ArrowIcon,
  CursorIcon,
  DiamondIcon,
  EllipseIcon,
  EraserIcon,
  FrameIcon,
  HandIcon,
  ImageIcon,
  LineIcon,
  LockIcon,
  PenIcon,
  PolygonIcon,
  RectangleIcon,
  StarIcon,
  StickyNoteIcon,
  TextIcon,
  TriangleIcon,
  UnlockIcon,
} from '../icons'
import styles from './Toolbar.module.css'

interface ToolDef {
  type: ToolType
  label: string
  shortcut: string
  Icon: () => ReactElement
}

const TOOLS: ToolDef[] = [
  { type: 'selection', label: 'Selection', shortcut: 'V', Icon: CursorIcon },
  { type: 'rectangle', label: 'Rectangle', shortcut: 'R', Icon: RectangleIcon },
  { type: 'diamond', label: 'Diamond', shortcut: 'D', Icon: DiamondIcon },
  { type: 'triangle', label: 'Triangle', shortcut: 'G', Icon: TriangleIcon },
  { type: 'ellipse', label: 'Ellipse', shortcut: 'O', Icon: EllipseIcon },
  { type: 'star', label: 'Star', shortcut: 'S', Icon: StarIcon },
  { type: 'polygon', label: 'Polygon', shortcut: 'Y', Icon: PolygonIcon },
  { type: 'frame', label: 'Frame', shortcut: 'F', Icon: FrameIcon },
  { type: 'sticky-note', label: 'Sticky note', shortcut: 'N', Icon: StickyNoteIcon },
  { type: 'arrow', label: 'Arrow', shortcut: 'A', Icon: ArrowIcon },
  { type: 'line', label: 'Line', shortcut: 'L', Icon: LineIcon },
  { type: 'draw', label: 'Draw', shortcut: 'P', Icon: PenIcon },
  { type: 'text', label: 'Text', shortcut: 'T', Icon: TextIcon },
  { type: 'image', label: 'Insert image', shortcut: 'I', Icon: ImageIcon },
  { type: 'eraser', label: 'Eraser', shortcut: 'E', Icon: EraserIcon },
  { type: 'pan', label: 'Hand (pan)', shortcut: 'H', Icon: HandIcon },
]

export const Toolbar = () => {
  const activeTool = useUiStore((s) => s.activeTool)
  const setActiveTool = useUiStore((s) => s.setActiveTool)
  const toolLocked = useUiStore((s) => s.toolLocked)
  const setToolLocked = useUiStore((s) => s.setToolLocked)

  return (
    <div className={styles.toolbar} role="toolbar" aria-label="Drawing tools">
      {TOOLS.map(({ type, label, shortcut, Icon }) => (
        <button
          key={type}
          type="button"
          className={styles.button}
          data-active={activeTool === type}
          aria-pressed={activeTool === type}
          title={`${label} (${shortcut})`}
          onClick={() => setActiveTool(type)}
        >
          <Icon />
          <span className={styles.shortcutBadge}>{shortcut}</span>
        </button>
      ))}
      <div className={styles.divider} />
      <button
        type="button"
        className={`${styles.button} ${styles.lockButton}`}
        data-active={toolLocked}
        aria-pressed={toolLocked}
        title={toolLocked ? 'Keep selected tool active: on' : 'Keep selected tool active: off'}
        onClick={() => setToolLocked(!toolLocked)}
      >
        {toolLocked ? <LockIcon /> : <UnlockIcon />}
      </button>
    </div>
  )
}
