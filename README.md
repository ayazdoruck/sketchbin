# Sketchbin

Sketchbin is a fast, local-first drawing and diagramming app that runs
entirely in your browser. Sketch shapes, connect them with arrows, write
notes, and export your work — no account, no server, nothing leaves your
machine unless you choose to export it.

It is an original implementation inspired by the general category of
hand-drawn-style whiteboard tools (research notes on one such public product,
Excalidraw, are in [`research/`](research/) as UX inspiration only — no code,
assets, or branding from that product are used here).

## Features

- **Shapes**: rectangle, diamond, ellipse, line, arrow, freehand draw, text,
  and image insertion.
- **Selection & transforms**: click/marquee multi-select, move, resize
  (corner/edge handles, aspect-lock, resize-from-center), rotate, grouping.
- **Arrow-to-shape binding**: connect shapes with arrows that stay attached
  when you move the shapes around.
- **Styling**: stroke color, background color/fill style (hachure, cross-
  hatch, solid), stroke width/style, opacity, a clean-vs-sketchy "hand-drawn"
  render style, font size/alignment, and arrowhead style.
- **Canvas navigation**: zoom (buttons, keyboard, `Ctrl`+scroll), pan (Hand
  tool, Space-drag, scroll/trackpad), fit-to-screen, an optional grid.
- **Editing**: full undo/redo, copy/paste/duplicate, keyboard shortcuts for
  every tool and action, layer ordering.
- **Local persistence**: your drawing autosaves to the browser's IndexedDB
  and reopens exactly as you left it.
- **Export/import**: PNG, SVG, and Sketchbin's own JSON scene format
  (round-trip import supported for the JSON format).
- **Light and dark themes.**

See [`docs/implementation-plan.md`](docs/implementation-plan.md) for the
full, honest feature-completion status, including what's intentionally not
built yet.

## Technology stack

- [React 19](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/) (strict mode)
- [Vite](https://vite.dev/) for dev server and bundling
- [Zustand](https://github.com/pmndrs/zustand) for state management
- CSS Modules + CSS custom-property design tokens for styling (no CSS framework)
- The native Canvas 2D API for rendering
- [RoughJS](https://roughjs.com) for the hand-drawn "sketchy" stroke/fill style
- The native IndexedDB API for persistence (no storage wrapper library)
- [Vitest](https://vitest.dev/) for unit tests

The drawing engine itself (coordinate math, hit-testing, tool/gesture
handling, undo/redo, arrow-shape binding) is original code with no external
drawing/diagramming library. RoughJS is the one exception — a general-purpose,
MIT-licensed open-source library for procedural hand-drawn rendering, used
only for that specific effect. See
[`docs/technical-decisions.md`](docs/technical-decisions.md) for why each of
these choices was made and what the alternatives were.

## Getting started

Requires Node.js 18+.

```bash
npm install
npm run dev
```

Then open the printed `localhost` URL. The app works fully offline once
loaded — nothing is fetched from a server after the initial page load.

## Build

```bash
npm run build
```

Output goes to `dist/`. Preview the production build locally with:

```bash
npm run preview
```

## Tests

```bash
npm test
```

Runs the Vitest unit suite covering the geometry, resize, undo/redo history,
and arrow-binding logic in `src/engine/`. See
[`docs/testing-strategy.md`](docs/testing-strategy.md) for what's covered by
automated tests versus manual/interactive verification.

## Project structure

```
sketchbin/
  src/
    types/        Drawing data model (element types)
    engine/        The drawing engine: geometry, hit-testing, rendering,
                   tool/gesture handling, undo-redo history — framework-
                   agnostic, no React imports
    state/         Two Zustand stores (the scene, and UI/viewport state)
    persistence/   IndexedDB autosave/restore, PNG/SVG/JSON export/import
    components/    React UI: canvas host, toolbar, properties panel,
                   context menu, dialogs, status/zoom bars
    hooks/         Global keyboard shortcut handling
    styles/        Design tokens and global reset
  research/        Black-box UX research notes (inspiration source, see above)
  docs/            Architecture, data model, rendering engine, state
                   management, technical decisions, testing strategy,
                   implementation plan, and progress log
```

Start with [`docs/architecture.md`](docs/architecture.md) for an overview of
how the pieces fit together.
