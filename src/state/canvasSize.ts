/** Tiny module-level registry so non-canvas UI (zoom controls, fit-to-screen) can read the current
 * canvas viewport pixel size without prop-drilling or React context. Written by CanvasStage's resize
 * observer; read on demand — it is not reactive state. */
let size = { width: window.innerWidth, height: window.innerHeight }

export const setCanvasSize = (width: number, height: number): void => {
  size = { width, height }
}

export const getCanvasSize = (): { width: number; height: number } => size
