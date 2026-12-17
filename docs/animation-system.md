# Sketchbin — Animation System

## 1. Approach: CSS-first, no animation library

Every animation in Sketchbin is a CSS transition or `@keyframes` animation,
driven by design tokens and two small React primitives
(`hooks/usePresence.ts` and the `data-motion`/`data-visible` attribute
convention below). No animation library (Framer Motion, React Spring, GSAP,
etc.) is used.

**Why**: the app's interaction surface (floating toolbar/panels, dialogs,
menus, a toast, a save-status pill) is exactly the class of UI that CSS
transitions handle natively and efficiently — opacity/transform transitions
run on the compositor thread, need no JS on the animation's hot path, and add
no dependency weight. A library like Framer Motion earns its cost on
orchestrated, physics-based, gesture-driven animation (drag-to-reorder lists,
shared-layout transitions) — none of which this phase needed. Revisit this
decision if a future phase (e.g. a reordering drawing library, or
collaborator-cursor interpolation) needs spring physics or shared-element
transitions CSS can't express cleanly.

## 2. Design tokens (`styles/tokens.css`)

```css
--sb-duration-fast: 110ms;   /* hover/press feedback, menus, context menus */
--sb-duration-base: 160ms;   /* dialogs, panels, toast */
--sb-duration-slow: 240ms;   /* floating-island entrance on mount */

--sb-ease-standard: cubic-bezier(0.4, 0, 0.2, 1);    /* general-purpose */
--sb-ease-decelerate: cubic-bezier(0, 0, 0.2, 1);     /* entrances */
--sb-ease-accelerate: cubic-bezier(0.4, 0, 1, 1);     /* exits */
--sb-ease-spring: cubic-bezier(0.34, 1.56, 0.64, 1);  /* reserved for a playful overshoot; not yet used */
```

Durations are separate tokens from easing (rather than only shipping the
combined `--sb-transition-fast`/`-base` shorthands that already existed) so a
`@keyframes` animation's `animation-duration` can reference a plain time value
too — shorthand transition strings can't be decomposed in CSS.

## 3. Reduced motion

Three independent layers, so no component ever needs its own reduced-motion
branch:

1. **Token collapse**: under `@media (prefers-reduced-motion: reduce)` *or*
   `:root[data-motion='reduced']`, all three duration tokens drop to
   `0.01ms` (not `0ms` — some browsers don't reliably fire transition-end
   style recalculation for an exactly-zero duration; this is the standard
   workaround). Every transition/animation written against the duration
   tokens is instant without being deleted from the code.
2. **Universal guard** (`styles/global.css`): a belt-and-suspenders rule
   forcing `animation-duration`/`transition-duration` to `0.01ms !important`
   on every element under the same conditions, catching anything that might
   someday hardcode a duration instead of using the tokens.
3. **JS-side instant toggling** (`hooks/usePresence.ts`): skips the
   `requestAnimationFrame`/`setTimeout` choreography entirely when reduced
   motion is active, so there's no artificial delay left over even though the
   *visual* transition is already instant.

**Three ways reduced motion gets decided**, in `uiStore.ts`'s
`isReducedMotionActive()`:
- User explicitly chose **Reduce motion** in the app menu → always reduced.
- User explicitly chose **full** (by toggling it back off) → never reduced,
  even if the OS says otherwise.
- Otherwise (`'system'`, the default) → follows the OS
  `prefers-reduced-motion` media query live (no JS listener needed — see
  `App.tsx`: the `'system'` case sets no `data-motion` attribute at all,
  letting the CSS media query alone decide, which stays correct even if the
  OS preference changes mid-session without a reload).

The explicit choice (and the theme) persists across reloads via
`state/localPrefs.ts` (localStorage) — this predates any account system and
will migrate to the cloud-backed user-preferences table once Priority 3
exists (see `progress.md`).

## 4. The presence pattern (open/close animations)

React's `{isOpen && <Dialog/>}` has no way to animate an exit — the element is
simply gone the instant `isOpen` flips. `hooks/usePresence.ts` fixes this with
two booleans:

- `shouldRender`: whether to mount the element at all.
- `isVisible`: which appearance to animate toward — reflected in CSS as
  `data-visible="true"|"false"` on the component's own root element(s).

Sequence on open: `shouldRender` flips true immediately; `isVisible` flips
true one `requestAnimationFrame` later (not the same frame — if both flipped
together, the browser can coalesce them into a single paint and the
transition would never play, since there'd be no "before" state to animate
from). Sequence on close: `isVisible` flips false immediately (the CSS
transition starts playing toward the closed appearance), and `shouldRender`
flips false only after `durationMs` via `setTimeout`, once the exit transition
has had time to finish.

Each CSS module then only needs two rules per animated element:

```css
.dialog {
  opacity: 0;
  transform: scale(0.95) translateY(6px);
  transition: opacity var(--sb-duration-base) var(--sb-ease-decelerate),
              transform var(--sb-duration-base) var(--sb-ease-decelerate);
}
.dialog[data-visible='true'] {
  opacity: 1;
  transform: scale(1) translateY(0);
}
```

Used by: `Dialogs/DialogHost.tsx` (shortcuts + clear-canvas dialogs, shared
backdrop+dialog wrapper), `ContextMenu/ContextMenu.tsx` (scales in from the
click point — `transform-origin: top left` matches how the menu is
positioned at the cursor), `StatusBar.tsx`'s app-menu dropdown (scales in
from the bottom-left, since that floating island sits at the bottom of the
screen and the menu opens upward), `PropertiesPanel/PropertiesPanel.tsx`
(slides in from the left edge it's anchored to), and
`Layout/AppShell.tsx`'s toast.

One wrinkle each of these needed to solve: the menu/dialog/toast content
depends on *which* dialog or menu state was last open, but that state can
already be `null` while the exit animation is still playing. Each of these
components keeps a `useRef` snapshot of the last non-null value and renders
*that* during the exit transition, rather than rendering nothing.

## 5. Mount (entrance) animations

The floating toolbar and the two bottom status-bar islands don't have an
open/close concept — they're just always there — so instead of the presence
pattern they get a one-shot `@keyframes` animation with `animation-fill-mode:
both`, applied directly in their own CSS module:

```css
@keyframes toolbarIn {
  from { opacity: 0; transform: translateX(-50%) translateY(-8px) scale(0.97); }
  to   { opacity: 1; transform: translateX(-50%) translateY(0) scale(1); }
}
.toolbar {
  animation: toolbarIn var(--sb-duration-slow) var(--sb-ease-decelerate) both;
}
```

The `translateX(-50%)` (this toolbar's horizontal centering) had to be baked
into *both* keyframe states rather than left as a separate static `transform`
rule — an element can only have one `transform` value at a time, so an
animated `transform` silently overwrites a plain CSS `transform` rule on the
same element for the animation's duration. `animation-fill-mode: both` is
what makes the final keyframe's values persist permanently after the
animation completes (otherwise the element would snap back to its
un-animated base styles once the one-shot animation finished).

## 6. Micro-interactions

- **Press feedback**: icon buttons (`StatusBar.module.css#.iconButton`,
  shared by the status bar and the zoom control) scale to `0.92` on `:active`.
- **Hover feedback**: pre-existing background-color transitions on toolbar/
  menu buttons, now explicitly driven by the duration tokens rather than a
  hardcoded value.
- **Focus**: `:focus-visible` (`styles/global.css`) now transitions its
  outline offset instead of snapping.
- **Loading**: two shared keyframes/utility classes in `global.css`,
  `.sb-spin` (continuous rotation, used by the save-status "Saving…" spinner)
  and `.sb-pulse` (opacity breathing, not yet used by anything but available
  for a future loading placeholder).

## 7. What this phase deliberately does not cover

- **Canvas-drawn content is never animated.** The mission is explicit that
  animating drawing objects would interfere with precise editing, and
  `sceneRenderer.ts` draws imperatively on state change, not on a continuous
  render loop — adding a canvas-level animation (e.g. a pulsing "loading"
  image placeholder) would require switching to a continuous
  `requestAnimationFrame` loop purely for that cosmetic effect, which wasn't
  judged worth the added complexity/battery cost for this phase.
- **No dashboard, navigation, sidebar, tab, drawer, or breadcrumb
  animations** — none of those surfaces exist yet (they depend on Priority 3
  accounts/cloud existing first). This file will be extended, not replaced,
  when they're built.
- **No custom tooltip component.** Tooltips are still the browser's native
  `title` attribute, which cannot be animated or styled. Building a custom,
  animated tooltip system was judged out of scope for this pass; noted here
  rather than silently skipped.
- **No performance profiling of the animations themselves** (frame-rate
  captures, paint timing). All animations are opacity/transform-only by
  design (compositor-friendly, no layout thrash), which is a reasonable
  proxy for "won't janky" without having separately benchmarked it.

## 8. New save-status indicator (built alongside this phase)

Not strictly an animation-system item, but introduced in the same pass
because it's the first thing to exercise the presence pattern against a
*state machine* rather than a simple boolean:
`components/SaveStatus/SaveStatusIndicator.tsx` reflects
`uiStore.saveStatus` (`'idle' | 'saving' | 'saved' | 'error'`), driven by
`persistence/autosave.ts`. This is deliberately the same shape Priority 3's
cloud sync will extend (adding states like `'offline'`/`'sync-pending'` per
the mission's §7.2), not a one-off local-only widget. While making this
change, `autosave.ts` was also tightened to only schedule a write when
`elements`/`elementOrder` actually changed (previously it fired on *any*
scene-store change, including pure selection changes that don't touch
drawing content) — directly in service of the mission's "avoid unnecessary
database writes" requirement.
