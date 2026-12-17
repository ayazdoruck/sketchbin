import { useUiStore } from '../../state/uiStore'
import { fitToScreen, resetZoomTo100, zoomByFactor } from '../../engine/viewportActions'
import { ZoomInIcon, ZoomOutIcon } from '../icons'
import styles from './StatusBar.module.css'

export const ZoomControl = () => {
  const zoom = useUiStore((s) => s.viewport.zoom)

  return (
    <div className={styles.bottomRight}>
      <button type="button" className={styles.iconButton} title="Zoom out (Ctrl+-)" onClick={() => zoomByFactor(0.8)}>
        <ZoomOutIcon />
      </button>
      <button type="button" className={styles.zoomLabel} title="Reset zoom to 100% (Ctrl+0)" onClick={resetZoomTo100}>
        {Math.round(zoom * 100)}%
      </button>
      <button type="button" className={styles.iconButton} title="Zoom in (Ctrl++)" onClick={() => zoomByFactor(1.25)}>
        <ZoomInIcon />
      </button>
      <div className={styles.divider} />
      <button type="button" className={styles.iconButton} title="Fit to screen (Shift+1)" onClick={fitToScreen}>
        ⤢
      </button>
    </div>
  )
}
