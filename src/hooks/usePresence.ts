import { useEffect, useRef, useState } from 'react'
import { useUiStore } from '../state/uiStore'

/**
 * Keeps a conditionally-rendered element mounted for `durationMs` after `isOpen` goes false, so a
 * CSS exit transition has time to play before the element actually leaves the DOM — React's plain
 * `{isOpen && <X/>}` has no concept of "animate out, then unmount."
 *
 * Returns `shouldRender` (whether to render at all) and `isVisible` (the flag to reflect as
 * `data-visible` / a class in CSS: true = animate to the "open" appearance, false = animate to the
 * "closed" one). On open, `isVisible` is deliberately set one frame after `shouldRender` so the
 * element first paints in its closed appearance and then transitions — without that one-frame gap,
 * the browser can coalesce both style states into a single paint and the transition never plays.
 *
 * Automatically collapses to an instant, non-animated toggle when reduced motion is active, so
 * callers never need their own reduced-motion branch.
 */
export const usePresence = (isOpen: boolean, durationMs = 160): { shouldRender: boolean; isVisible: boolean } => {
  const reducedMotion = useUiStore((s) => s.isReducedMotionActive())
  const [shouldRender, setShouldRender] = useState(isOpen)
  const [isVisible, setIsVisible] = useState(isOpen)
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current)

    if (isOpen) {
      setShouldRender(true)
      if (reducedMotion) {
        setIsVisible(true)
        return
      }
      const raf = requestAnimationFrame(() => setIsVisible(true))
      return () => cancelAnimationFrame(raf)
    }

    setIsVisible(false)
    if (reducedMotion) {
      setShouldRender(false)
      return
    }
    timeoutRef.current = setTimeout(() => setShouldRender(false), durationMs)
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current)
    }
  }, [isOpen, durationMs, reducedMotion])

  return { shouldRender, isVisible }
}
