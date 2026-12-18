import { useSceneStore } from '../state/sceneStore'
import { useUiStore } from '../state/uiStore'
import { useAuthStore } from '../state/authStore'
import * as library from '../persistence/library'

/**
 * Dev-only manual QA hook. Exposes the live store instances on `window.__sketchbinDev` so they can
 * be inspected and driven directly from the browser console or from automated interactive testing,
 * without going through a separate (and store-instance-mismatched) dynamic import. Gated by
 * `import.meta.env.DEV`, so this is dead code — and the stores are not bundled for nothing — in a
 * production build; Vite statically eliminates the branch.
 */
export const installDevTools = (): void => {
  if (!import.meta.env.DEV) return
  ;(window as unknown as { __sketchbinDev: Record<string, unknown> }).__sketchbinDev = {
    scene: useSceneStore,
    ui: useUiStore,
    auth: useAuthStore,
    library,
  }
}
