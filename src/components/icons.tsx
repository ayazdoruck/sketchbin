import type { SVGProps } from 'react'

const base: SVGProps<SVGSVGElement> = {
  width: 20,
  height: 20,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
}

export const CursorIcon = () => (
  <svg {...base}>
    <path d="M5 3l6.5 16 2-6.5L20 10.5z" />
  </svg>
)

export const RectangleIcon = () => (
  <svg {...base}>
    <rect x="4" y="6" width="16" height="12" rx="1.5" />
  </svg>
)

export const DiamondIcon = () => (
  <svg {...base}>
    <path d="M12 4l8 8-8 8-8-8z" />
  </svg>
)

export const TriangleIcon = () => (
  <svg {...base}>
    <path d="M12 4l9 16H3z" />
  </svg>
)

export const StarIcon = () => (
  <svg {...base}>
    <path d="M12 3.5l2.47 5.18 5.53.63-4.1 3.9 1.07 5.54L12 15.9l-4.97 2.85 1.07-5.54-4.1-3.9 5.53-.63z" />
  </svg>
)

export const PolygonIcon = () => (
  <svg {...base}>
    <path d="M12 3L19.8 7.5L19.8 16.5L12 21L4.2 16.5L4.2 7.5Z" />
  </svg>
)

export const FrameIcon = () => (
  <svg {...base}>
    <path d="M7 3v18" />
    <path d="M17 3v18" />
    <path d="M3 7h18" />
    <path d="M3 17h18" />
  </svg>
)

export const StickyNoteIcon = () => (
  <svg {...base}>
    <path d="M5 4h10l4 4v12H5z" />
    <path d="M15 4v4h4" />
  </svg>
)

export const EllipseIcon = () => (
  <svg {...base}>
    <ellipse cx="12" cy="12" rx="8" ry="6.5" />
  </svg>
)

export const ArrowIcon = () => (
  <svg {...base}>
    <path d="M5 19L19 5" />
    <path d="M9 5h10v10" />
  </svg>
)

export const LineIcon = () => (
  <svg {...base}>
    <path d="M5 19L19 5" />
  </svg>
)

export const PenIcon = () => (
  <svg {...base}>
    <path d="M4 18c2-5 3-9 5-9s1 6 3 6 2-8 4-8 2 7 4 7" />
  </svg>
)

export const TextIcon = () => (
  <svg {...base}>
    <path d="M5 6h14" />
    <path d="M12 6v12" />
    <path d="M9 18h6" />
  </svg>
)

export const ImageIcon = () => (
  <svg {...base}>
    <rect x="4" y="5" width="16" height="14" rx="1.5" />
    <circle cx="9" cy="10" r="1.4" />
    <path d="M5 17l5-5 3 3 2-2 4 4" />
  </svg>
)

export const HandIcon = () => (
  <svg {...base}>
    <path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12" />
    <path d="M11 11.5V4a1.5 1.5 0 0 1 3 0v8" />
    <path d="M14 11.5V5a1.5 1.5 0 0 1 3 0v8" />
    <path d="M17 12.5V8a1.5 1.5 0 0 1 3 0v7c0 3.5-2 6.5-6 6.5h-2c-3 0-4.2-1-5.6-3L4 15c-.6-1 .2-2 1.2-1.7L8 14" />
  </svg>
)

export const EraserIcon = () => (
  <svg {...base}>
    <path d="M14 4l6 6-9 9H7l-3-3z" />
    <path d="M11 20H6l-3-3" />
  </svg>
)

export const LockIcon = () => (
  <svg {...base}>
    <rect x="5" y="11" width="14" height="9" rx="1.5" />
    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
  </svg>
)

export const UnlockIcon = () => (
  <svg {...base}>
    <rect x="5" y="11" width="14" height="9" rx="1.5" />
    <path d="M8 11V7a4 4 0 0 1 7-2.6" />
  </svg>
)

export const UndoIcon = () => (
  <svg {...base}>
    <path d="M7 10H17a4 4 0 0 1 0 8h-2" />
    <path d="M10 6l-4 4 4 4" />
  </svg>
)

export const RedoIcon = () => (
  <svg {...base}>
    <path d="M17 10H7a4 4 0 0 0 0 8h2" />
    <path d="M14 6l4 4-4 4" />
  </svg>
)

export const ZoomInIcon = () => (
  <svg {...base}>
    <circle cx="10.5" cy="10.5" r="6.5" />
    <path d="M10.5 8v5M8 10.5h5" />
    <path d="M19 19l-3.5-3.5" />
  </svg>
)

export const ZoomOutIcon = () => (
  <svg {...base}>
    <circle cx="10.5" cy="10.5" r="6.5" />
    <path d="M8 10.5h5" />
    <path d="M19 19l-3.5-3.5" />
  </svg>
)

export const TrashIcon = () => (
  <svg {...base}>
    <path d="M5 7h14" />
    <path d="M9 7V5h6v2" />
    <path d="M7 7l1 13h8l1-13" />
  </svg>
)

export const DownloadIcon = () => (
  <svg {...base}>
    <path d="M12 4v11" />
    <path d="M7.5 11.5L12 16l4.5-4.5" />
    <path d="M5 19h14" />
  </svg>
)

export const UploadIcon = () => (
  <svg {...base}>
    <path d="M12 16V5" />
    <path d="M7.5 9.5L12 5l4.5 4.5" />
    <path d="M5 19h14" />
  </svg>
)

export const SunIcon = () => (
  <svg {...base}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M2 12h2M20 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4" />
  </svg>
)

export const MoonIcon = () => (
  <svg {...base}>
    <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />
  </svg>
)

export const MenuIcon = () => (
  <svg {...base}>
    <circle cx="12" cy="6" r="1.3" fill="currentColor" stroke="none" />
    <circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none" />
    <circle cx="12" cy="18" r="1.3" fill="currentColor" stroke="none" />
  </svg>
)

export const GroupIcon = () => (
  <svg {...base}>
    <rect x="3.5" y="3.5" width="9" height="9" rx="1" />
    <rect x="11.5" y="11.5" width="9" height="9" rx="1" />
  </svg>
)

export const DuplicateIcon = () => (
  <svg {...base}>
    <rect x="4" y="8" width="11" height="12" rx="1.5" />
    <path d="M8 8V5.5A1.5 1.5 0 0 1 9.5 4H18a2 2 0 0 1 2 2v8.5a1.5 1.5 0 0 1-1.5 1.5H16" />
  </svg>
)

export const BringForwardIcon = () => (
  <svg {...base}>
    <rect x="4" y="4" width="10" height="10" rx="1" opacity="0.45" />
    <rect x="10" y="10" width="10" height="10" rx="1" />
  </svg>
)

export const SendBackwardIcon = () => (
  <svg {...base}>
    <rect x="10" y="10" width="10" height="10" rx="1" opacity="0.45" />
    <rect x="4" y="4" width="10" height="10" rx="1" />
  </svg>
)

export const CloseIcon = () => (
  <svg {...base} width={16} height={16}>
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
)

export const CheckIcon = () => (
  <svg {...base} width={16} height={16}>
    <path d="M5 12l5 5 9-10" />
  </svg>
)

export const SpinnerIcon = () => (
  <svg {...base} width={14} height={14}>
    <path d="M12 3a9 9 0 1 1-6.36 2.64" />
  </svg>
)

export const AlertIcon = () => (
  <svg {...base} width={14} height={14}>
    <path d="M12 4l9 16H3z" />
    <path d="M12 10v4" />
    <circle cx="12" cy="17.2" r="0.6" fill="currentColor" stroke="none" />
  </svg>
)

export const UserIcon = () => (
  <svg {...base} width={16} height={16}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 20c0-4.4 3.6-7 8-7s8 2.6 8 7" />
  </svg>
)

export const TemplatesIcon = () => (
  <svg {...base}>
    <rect x="3" y="3" width="7" height="7" rx="1" />
    <circle cx="17.5" cy="6.5" r="3.5" />
    <path d="M3 21v-7h7v7z" />
    <path d="M14 21l3.5-7 3.5 7z" />
  </svg>
)

export const LibraryIcon = () => (
  <svg {...base}>
    <rect x="3" y="4" width="7" height="16" rx="1" />
    <rect x="14" y="4" width="7" height="16" rx="1" />
  </svg>
)

export const DashboardIcon = () => (
  <svg {...base}>
    <rect x="3" y="3" width="8" height="8" rx="1" />
    <rect x="13" y="3" width="8" height="8" rx="1" />
    <rect x="3" y="13" width="8" height="8" rx="1" />
    <rect x="13" y="13" width="8" height="8" rx="1" />
  </svg>
)

export const SearchIcon = () => (
  <svg {...base} width={16} height={16}>
    <circle cx="11" cy="11" r="7" />
    <path d="M21 21l-4.35-4.35" />
  </svg>
)
