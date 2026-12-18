import { create } from 'zustand'
import { DEFAULT_POLYGON_SIDES, DEFAULT_STYLE, MAX_POLYGON_SIDES, MIN_POLYGON_SIDES, type StyleDefaults } from '../engine/elements/factory'
import { readLocalPrefs, writeLocalPref } from './localPrefs'

export type ToolType =
  | 'selection'
  | 'rectangle'
  | 'diamond'
  | 'ellipse'
  | 'triangle'
  | 'star'
  | 'polygon'
  | 'frame'
  | 'sticky-note'
  | 'line'
  | 'arrow'
  | 'draw'
  | 'text'
  | 'image'
  | 'pan'
  | 'eraser'

export interface Viewport {
  scrollX: number
  scrollY: number
  zoom: number
}

export type ThemeMode = 'light' | 'dark'

/** Local-autosave lifecycle, shown by `SaveStatusIndicator`. 'idle' = nothing to report yet (no
 * change has happened this session). This is deliberately the same shape Priority 3's cloud sync
 * will extend (adding e.g. 'offline'/'sync-pending') rather than a one-off local-only concept. */
export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error'

/** Local IndexedDB autosave and cloud sync are two independent pipelines — reported separately
 * rather than merged into `SaveStatus`, since a signed-in user can have "saved locally, cloud sync
 * failed" (bad network) or vice versa, and collapsing both into one status would hide that. */
export type CloudSyncStatus = 'idle' | 'syncing' | 'synced' | 'error' | 'conflict'

/** 'system' follows the OS `prefers-reduced-motion` media query; 'reduced'/'full' are explicit
 * user overrides from the app menu, and win regardless of what the OS reports. */
export type MotionPreference = 'system' | 'reduced' | 'full'

interface UiState {
  activeTool: ToolType
  toolLocked: boolean
  style: StyleDefaults
  /** Side count for the *next* polygon drawn with the Polygon tool (3-12). Lives outside
   * `StyleDefaults` since it's geometry, not a visual style — same reasoning as why `roundness`
   * isn't in there either. Carries forward across tool switches, same as every other style default. */
  polygonSides: number
  viewport: Viewport
  theme: ThemeMode
  motionPreference: MotionPreference
  isGridVisible: boolean
  isRulersVisible: boolean
  contextMenu: { x: number; y: number } | null
  dialog: 'shortcuts' | 'clear-confirm' | 'auth' | 'cloud-conflict' | 'templates' | 'library' | 'profile' | 'dashboard' | null
  commandPaletteOpen: boolean
  statusMessage: string | null
  saveStatus: SaveStatus
  lastSavedAt: number | null
  cloudSyncStatus: CloudSyncStatus

  setActiveTool: (tool: ToolType) => void
  setToolLocked: (locked: boolean) => void
  updateStyle: (patch: Partial<StyleDefaults>) => void
  setPolygonSides: (sides: number) => void
  setViewport: (patch: Partial<Viewport>) => void
  toggleTheme: () => void
  setTheme: (theme: ThemeMode) => void
  setMotionPreference: (preference: MotionPreference) => void
  /** True if animations should be suppressed right now — either the user explicitly chose
   * 'reduced', or chose 'system' and the OS itself currently reports prefers-reduced-motion. */
  isReducedMotionActive: () => boolean
  toggleGrid: () => void
  toggleRulers: () => void
  setContextMenu: (menu: { x: number; y: number } | null) => void
  setDialog: (dialog: UiState['dialog']) => void
  setCommandPaletteOpen: (open: boolean) => void
  setStatusMessage: (message: string | null) => void
  setSaveStatus: (status: SaveStatus) => void
  setCloudSyncStatus: (status: CloudSyncStatus) => void
}

const prefersDark =
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches

const systemPrefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' && (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false)

const savedPrefs = readLocalPrefs()

/** Default ink color per theme — the canvas background itself switches with the theme (see
 * sceneRenderer's palette), so the default stroke color must follow it or new shapes would render
 * invisibly (dark ink on a dark canvas). Swapped automatically only while the user hasn't picked a
 * custom stroke color away from this default — see toggleTheme/setTheme below. */
export const INK_FOR_THEME: Record<ThemeMode, string> = { light: '#211d14', dark: '#f3efe6' }

const swapInkForTheme = (style: StyleDefaults, nextTheme: ThemeMode): StyleDefaults => {
  const otherInk = INK_FOR_THEME[nextTheme === 'light' ? 'dark' : 'light']
  if (style.strokeColor !== otherInk) return style
  return { ...style, strokeColor: INK_FOR_THEME[nextTheme] }
}

const initialTheme: ThemeMode = savedPrefs.theme ?? (prefersDark ? 'dark' : 'light')

export const useUiStore = create<UiState>((set, get) => ({
  activeTool: 'selection',
  toolLocked: false,
  style: { ...DEFAULT_STYLE, strokeColor: INK_FOR_THEME[initialTheme] },
  polygonSides: DEFAULT_POLYGON_SIDES,
  viewport: { scrollX: 0, scrollY: 0, zoom: 1 },
  theme: initialTheme,
  motionPreference: savedPrefs.motionPreference ?? 'system',
  isGridVisible: false,
  isRulersVisible: false,
  contextMenu: null,
  dialog: null,
  commandPaletteOpen: false,
  statusMessage: null,
  saveStatus: 'idle',
  lastSavedAt: null,
  cloudSyncStatus: 'idle',

  setActiveTool: (tool) => set({ activeTool: tool, contextMenu: null }),
  setToolLocked: (locked) => set({ toolLocked: locked }),
  updateStyle: (patch) => set((s) => ({ style: { ...s.style, ...patch } })),
  setPolygonSides: (sides) => set({ polygonSides: Math.min(MAX_POLYGON_SIDES, Math.max(MIN_POLYGON_SIDES, Math.round(sides))) }),
  setViewport: (patch) => set((s) => ({ viewport: { ...s.viewport, ...patch } })),
  toggleTheme: () =>
    set((s) => {
      const theme = s.theme === 'light' ? 'dark' : 'light'
      writeLocalPref('theme', theme)
      return { theme, style: swapInkForTheme(s.style, theme) }
    }),
  setTheme: (theme) =>
    set((s) => {
      writeLocalPref('theme', theme)
      return { theme, style: swapInkForTheme(s.style, theme) }
    }),
  setMotionPreference: (preference) => {
    writeLocalPref('motionPreference', preference)
    set({ motionPreference: preference })
  },
  isReducedMotionActive: () => {
    const preference = get().motionPreference
    if (preference === 'reduced') return true
    if (preference === 'full') return false
    return systemPrefersReducedMotion()
  },
  toggleGrid: () => set((s) => ({ isGridVisible: !s.isGridVisible })),
  toggleRulers: () => set((s) => ({ isRulersVisible: !s.isRulersVisible })),
  setContextMenu: (menu) => set({ contextMenu: menu }),
  setDialog: (dialog) => set({ dialog }),
  setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
  setStatusMessage: (message) => set({ statusMessage: message }),
  setSaveStatus: (status) => set({ saveStatus: status, lastSavedAt: status === 'saved' ? Date.now() : get().lastSavedAt }),
  setCloudSyncStatus: (status) => set({ cloudSyncStatus: status }),
}))
