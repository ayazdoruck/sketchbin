import { useState } from 'react'
import { useSceneStore } from '../../state/sceneStore'
import { useUiStore } from '../../state/uiStore'
import { useAuthStore } from '../../state/authStore'
import { isSupabaseConfigured } from '../../lib/supabaseClient'
import { exportToJson, exportToPng, exportToSvg, downloadBlob } from '../../persistence/exportImport'
import { openSketchbinFilePicker } from '../../persistence/importFlow'
import { usePresence } from '../../hooks/usePresence'
import { CheckIcon, DashboardIcon, DownloadIcon, LibraryIcon, MenuIcon, MoonIcon, RedoIcon, SearchIcon, SunIcon, TemplatesIcon, TrashIcon, UndoIcon, UploadIcon, UserIcon } from '../icons'
import styles from './StatusBar.module.css'

const CANVAS_BACKGROUNDS = ['transparent', '#ffffff', '#f5f5f4', '#fef3c7', '#e0f2fe', '#1e1e2e']

export const StatusBar = () => {
  const [menuOpen, setMenuOpen] = useState(false)
  const { shouldRender: menuShouldRender, isVisible: menuVisible } = usePresence(menuOpen, 120)
  const elements = useSceneStore((s) => s.elements)
  const elementOrder = useSceneStore((s) => s.elementOrder)
  const selectedIds = useSceneStore((s) => s.selectedIds)
  const canvasBackgroundColor = useSceneStore((s) => s.canvasBackgroundColor)
  const setCanvasBackgroundColor = useSceneStore((s) => s.setCanvasBackgroundColor)
  const undo = useSceneStore((s) => s.undo)
  const redo = useSceneStore((s) => s.redo)
  const canUndo = useSceneStore((s) => s.canUndo())
  const canRedo = useSceneStore((s) => s.canRedo())
  const replaceScene = useSceneStore((s) => s.replaceScene)
  const theme = useUiStore((s) => s.theme)
  const toggleTheme = useUiStore((s) => s.toggleTheme)
  const isGridVisible = useUiStore((s) => s.isGridVisible)
  const toggleGrid = useUiStore((s) => s.toggleGrid)
  const isRulersVisible = useUiStore((s) => s.isRulersVisible)
  const toggleRulers = useUiStore((s) => s.toggleRulers)
  const setMotionPreference = useUiStore((s) => s.setMotionPreference)
  const isReducedMotionActive = useUiStore((s) => s.isReducedMotionActive())
  const setDialog = useUiStore((s) => s.setDialog)
  const setStatusMessage = useUiStore((s) => s.setStatusMessage)
  const setCommandPaletteOpen = useUiStore((s) => s.setCommandPaletteOpen)
  const authStatus = useAuthStore((s) => s.status)
  const authEmail = useAuthStore((s) => s.email)
  const authDisplayName = useAuthStore((s) => s.displayName)
  const signOut = useAuthStore((s) => s.signOut)

  const closeMenu = () => setMenuOpen(false)

  const handleExportJson = () => {
    downloadBlob(exportToJson(elements, elementOrder, canvasBackgroundColor), 'sketchbin-drawing.sketchbin.json')
    closeMenu()
  }

  const handleExportPng = async () => {
    try {
      // scene.canvasBackgroundColor is 'transparent' when the user hasn't customized it (export
      // stays a clean transparent PNG, the useful default for pasting elsewhere) or a literal color
      // when they have (export then honors their deliberate customization) — exportToPng's own
      // `backgroundColor` parameter uses that exact same shape, so no translation is needed here.
      const blob = await exportToPng(elements, elementOrder, selectedIds, canvasBackgroundColor)
      downloadBlob(blob, 'sketchbin-drawing.png')
    } catch {
      setStatusMessage('PNG export failed.')
    }
    closeMenu()
  }

  const handleExportSvg = () => {
    downloadBlob(exportToSvg(elements, elementOrder, canvasBackgroundColor), 'sketchbin-drawing.svg')
    closeMenu()
  }

  const handleImport = async () => {
    closeMenu()
    try {
      const imported = await openSketchbinFilePicker()
      if (!imported) return
      replaceScene(imported.elements, imported.elementOrder, imported.canvasBackgroundColor)
      setStatusMessage(`Imported ${imported.elementCount} element${imported.elementCount === 1 ? '' : 's'}.`)
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Could not import this file.')
    }
  }

  return (
    <>
      {menuShouldRender && <div className={styles.backdrop} onClick={closeMenu} />}
      <div className={styles.bottomLeft}>
        <button type="button" className={styles.iconButton} title="Undo (Ctrl+Z)" disabled={!canUndo} onClick={() => undo()}>
          <UndoIcon />
        </button>
        <button type="button" className={styles.iconButton} title="Redo (Ctrl+Shift+Z)" disabled={!canRedo} onClick={() => redo()}>
          <RedoIcon />
        </button>
        <div className={styles.divider} />
        <div style={{ position: 'relative' }}>
          <button type="button" className={styles.iconButton} title="Menu" onClick={() => setMenuOpen((v) => !v)}>
            <MenuIcon />
          </button>
          {menuShouldRender && (
            <div className={styles.menuPanel} data-visible={menuVisible}>
              <button
                type="button"
                className={styles.menuItem}
                onClick={() => {
                  closeMenu()
                  setCommandPaletteOpen(true)
                }}
              >
                <SearchIcon /> Command palette
                <span className={styles.menuShortcut}>Ctrl+K</span>
              </button>
              <div className={styles.menuDivider} />
              {isSupabaseConfigured && authStatus === 'signed-in' && (
                <>
                  <div className={styles.menuSectionLabel}>{authDisplayName ?? authEmail}</div>
                  <button
                    type="button"
                    className={styles.menuItem}
                    onClick={() => {
                      closeMenu()
                      setDialog('dashboard')
                    }}
                  >
                    <DashboardIcon /> My Drawings
                  </button>
                  <button
                    type="button"
                    className={styles.menuItem}
                    onClick={() => {
                      closeMenu()
                      setDialog('profile')
                    }}
                  >
                    <UserIcon /> Profile
                  </button>
                  <button
                    type="button"
                    className={styles.menuItem}
                    onClick={() => {
                      closeMenu()
                      void signOut()
                    }}
                  >
                    <UserIcon /> Sign out
                  </button>
                  <div className={styles.menuDivider} />
                </>
              )}
              {isSupabaseConfigured && authStatus === 'signed-out' && (
                <>
                  <button
                    type="button"
                    className={styles.menuItem}
                    onClick={() => {
                      closeMenu()
                      setDialog('auth')
                    }}
                  >
                    <UserIcon /> Sign in / Create account
                  </button>
                  <div className={styles.menuDivider} />
                </>
              )}
              <button type="button" className={styles.menuItem} onClick={handleExportPng}>
                <DownloadIcon /> Export as PNG
              </button>
              <button type="button" className={styles.menuItem} onClick={handleExportSvg}>
                <DownloadIcon /> Export as SVG
              </button>
              <button type="button" className={styles.menuItem} onClick={handleExportJson}>
                <DownloadIcon /> Save as Sketchbin file
              </button>
              <button type="button" className={styles.menuItem} onClick={handleImport}>
                <UploadIcon /> Open Sketchbin file
              </button>
              <button
                type="button"
                className={styles.menuItem}
                onClick={() => {
                  closeMenu()
                  setDialog('templates')
                }}
              >
                <TemplatesIcon /> Templates
              </button>
              <button
                type="button"
                className={styles.menuItem}
                onClick={() => {
                  closeMenu()
                  setDialog('library')
                }}
              >
                <LibraryIcon /> Library
              </button>
              <div className={styles.menuDivider} />
              <button
                type="button"
                className={styles.menuItem}
                onClick={() => {
                  toggleTheme()
                  closeMenu()
                }}
              >
                {theme === 'light' ? <MoonIcon /> : <SunIcon />} {theme === 'light' ? 'Dark theme' : 'Light theme'}
              </button>
              <button type="button" className={styles.menuItem} onClick={toggleGrid}>
                ⊞ {isGridVisible ? 'Hide grid' : 'Show grid'}
              </button>
              <button type="button" className={styles.menuItem} onClick={toggleRulers}>
                ⊢ {isRulersVisible ? 'Hide rulers' : 'Show rulers'}
              </button>
              <div className={styles.menuSectionLabel}>Canvas background</div>
              <div className={styles.swatchRow}>
                {CANVAS_BACKGROUNDS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    className={`${styles.swatch} ${color === 'transparent' ? styles.swatchTransparent : ''}`}
                    style={color === 'transparent' ? undefined : { background: color }}
                    data-active={canvasBackgroundColor === color}
                    title={color === 'transparent' ? 'Theme default' : color}
                    onClick={() => setCanvasBackgroundColor(color)}
                  />
                ))}
                <input
                  type="color"
                  className={styles.colorInput}
                  value={canvasBackgroundColor.startsWith('#') ? canvasBackgroundColor : '#ffffff'}
                  onChange={(e) => setCanvasBackgroundColor(e.target.value)}
                  title="Custom canvas background"
                />
              </div>
              <button
                type="button"
                className={styles.menuItem}
                onClick={() => setMotionPreference(isReducedMotionActive ? 'full' : 'reduced')}
              >
                {isReducedMotionActive ? <CheckIcon /> : <span className={styles.menuItemIconSpacer} />} Reduce motion
              </button>
              <button
                type="button"
                className={styles.menuItem}
                onClick={() => {
                  setDialog('shortcuts')
                  closeMenu()
                }}
              >
                ⌨ Keyboard shortcuts
                <span className={styles.menuShortcut}>?</span>
              </button>
              <div className={styles.menuDivider} />
              <button
                type="button"
                className={`${styles.menuItem} ${styles.danger}`}
                onClick={() => {
                  setDialog('clear-confirm')
                  closeMenu()
                }}
              >
                <TrashIcon /> Clear canvas
              </button>
              <div className={styles.menuDivider} />
              <a
                className={styles.menuItem}
                href="https://ayazdoruck.site"
                target="_blank"
                rel="noopener noreferrer"
              >
                Made by <strong>@ayazdoruck</strong>
              </a>
            </div>
          )}
        </div>
      </div>
    </>
  )
}
