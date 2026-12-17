import { useEffect, useRef } from 'react'
import { CanvasStage } from '../Canvas/CanvasStage'
import { Toolbar } from '../Toolbar/Toolbar'
import { PropertiesPanel } from '../PropertiesPanel/PropertiesPanel'
import { StatusBar } from '../StatusBar/StatusBar'
import { ZoomControl } from '../StatusBar/ZoomControl'
import { ContextMenu } from '../ContextMenu/ContextMenu'
import { DialogHost } from '../Dialogs/DialogHost'
import { CommandPalette } from '../CommandPalette/CommandPalette'
import { SaveStatusIndicator } from '../SaveStatus/SaveStatusIndicator'
import { useUiStore } from '../../state/uiStore'
import { usePresence } from '../../hooks/usePresence'
import styles from './AppShell.module.css'

export const AppShell = () => {
  const statusMessage = useUiStore((s) => s.statusMessage)
  const setStatusMessage = useUiStore((s) => s.setStatusMessage)
  const { shouldRender: toastShouldRender, isVisible: toastVisible } = usePresence(statusMessage !== null, 180)
  const lastMessageRef = useRef(statusMessage)
  if (statusMessage) lastMessageRef.current = statusMessage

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
      <SaveStatusIndicator />
      <CanvasStage />
      <Toolbar />
      <PropertiesPanel />
      <StatusBar />
      <ZoomControl />
      <ContextMenu />
      <DialogHost />
      <CommandPalette />
      {toastShouldRender && (
        <div className={styles.toast} data-visible={toastVisible} role="status">
          {lastMessageRef.current}
        </div>
      )}
    </div>
  )
}
