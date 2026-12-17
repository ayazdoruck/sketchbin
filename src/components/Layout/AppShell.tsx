import { useEffect } from 'react'
import { CanvasStage } from '../Canvas/CanvasStage'
import { Toolbar } from '../Toolbar/Toolbar'
import { PropertiesPanel } from '../PropertiesPanel/PropertiesPanel'
import { StatusBar } from '../StatusBar/StatusBar'
import { ZoomControl } from '../StatusBar/ZoomControl'
import { ContextMenu } from '../ContextMenu/ContextMenu'
import { DialogHost } from '../Dialogs/DialogHost'
import { useUiStore } from '../../state/uiStore'
import styles from './AppShell.module.css'

export const AppShell = () => {
  const statusMessage = useUiStore((s) => s.statusMessage)
  const setStatusMessage = useUiStore((s) => s.setStatusMessage)

  useEffect(() => {
    if (!statusMessage) return
    const timer = setTimeout(() => setStatusMessage(null), 3500)
    return () => clearTimeout(timer)
  }, [statusMessage, setStatusMessage])

  return (
    <div className={styles.shell}>
      <div className={styles.brand}>
        <span className={styles.brandMark}>S</span>
        Sketchbin
      </div>
      <a className={styles.credit} href="https://ayazdoruck.site" target="_blank" rel="noopener noreferrer">
        Made by <span className={styles.creditHandle}>@ayazdoruck</span>
      </a>
      <CanvasStage />
      <Toolbar />
      <PropertiesPanel />
      <StatusBar />
      <ZoomControl />
      <ContextMenu />
      <DialogHost />
      {statusMessage && <div className={styles.toast}>{statusMessage}</div>}
    </div>
  )
}
