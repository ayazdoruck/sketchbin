import { create } from 'zustand'
import { DEFAULT_STYLE, type StyleDefaults } from '../engine/elements/factory'

export type ToolType =
  | 'selection'
  | 'rectangle'
  | 'diamond'
  | 'ellipse'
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

interface UiState {
  activeTool: ToolType
  toolLocked: boolean
  style: StyleDefaults
  viewport: Viewport
  theme: ThemeMode
  isGridVisible: boolean
  contextMenu: { x: number; y: number } | null
  dialog: 'shortcuts' | 'clear-confirm' | null
  statusMessage: string | null

  setActiveTool: (tool: ToolType) => void
  setToolLocked: (locked: boolean) => void
  updateStyle: (patch: Partial<StyleDefaults>) => void
  setViewport: (patch: Partial<Viewport>) => void
  toggleTheme: () => void
  setTheme: (theme: ThemeMode) => void
  toggleGrid: () => void
  setContextMenu: (menu: { x: number; y: number } | null) => void
  setDialog: (dialog: UiState['dialog']) => void
  setStatusMessage: (message: string | null) => void
}

const prefersDark =
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches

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

export const useUiStore = create<UiState>((set) => ({
  activeTool: 'selection',
  toolLocked: false,
  style: { ...DEFAULT_STYLE, strokeColor: INK_FOR_THEME[prefersDark ? 'dark' : 'light'] },
  viewport: { scrollX: 0, scrollY: 0, zoom: 1 },
  theme: prefersDark ? 'dark' : 'light',
  isGridVisible: false,
  contextMenu: null,
  dialog: null,
  statusMessage: null,

  setActiveTool: (tool) => set({ activeTool: tool, contextMenu: null }),
  setToolLocked: (locked) => set({ toolLocked: locked }),
  updateStyle: (patch) => set((s) => ({ style: { ...s.style, ...patch } })),
  setViewport: (patch) => set((s) => ({ viewport: { ...s.viewport, ...patch } })),
  toggleTheme: () =>
    set((s) => {
      const theme = s.theme === 'light' ? 'dark' : 'light'
      return { theme, style: swapInkForTheme(s.style, theme) }
    }),
  setTheme: (theme) => set((s) => ({ theme, style: swapInkForTheme(s.style, theme) })),
  toggleGrid: () => set((s) => ({ isGridVisible: !s.isGridVisible })),
  setContextMenu: (menu) => set({ contextMenu: menu }),
  setDialog: (dialog) => set({ dialog }),
  setStatusMessage: (message) => set({ statusMessage: message }),
}))
