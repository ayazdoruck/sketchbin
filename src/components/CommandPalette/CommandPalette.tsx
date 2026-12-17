import { useEffect, useMemo, useRef, useState } from 'react'
import { useUiStore } from '../../state/uiStore'
import { usePresence } from '../../hooks/usePresence'
import { buildCommands, type Command } from './commands'
import { SearchIcon } from '../icons'
import styles from './CommandPalette.module.css'

const matches = (command: Command, query: string): boolean => {
  const haystack = `${command.label} ${command.category} ${command.keywords ?? ''}`.toLowerCase()
  return query.split(/\s+/).filter(Boolean).every((term) => haystack.includes(term))
}

export const CommandPalette = () => {
  const open = useUiStore((s) => s.commandPaletteOpen)
  const setOpen = useUiStore((s) => s.setCommandPaletteOpen)
  const { shouldRender, isVisible } = usePresence(open, 140)
  const [commands, setCommands] = useState<Command[]>([])
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    setCommands(buildCommands())
    setQuery('')
    setActiveIndex(0)
    const raf = requestAnimationFrame(() => inputRef.current?.focus())
    return () => cancelAnimationFrame(raf)
  }, [open])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return commands
    return commands.filter((c) => matches(c, q))
  }, [commands, query])

  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`)
    el?.scrollIntoView({ block: 'nearest' })
  }, [activeIndex])

  if (!shouldRender) return null

  const close = () => setOpen(false)
  const runCommand = (command: Command) => {
    close()
    command.run()
  }

  // The global shortcut hook ignores keydown events targeting an input, so Escape/arrow
  // navigation/Enter must be handled locally here rather than relying on it.
  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIndex((i) => Math.min(i + 1, filtered.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIndex((i) => Math.max(i - 1, 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      const command = filtered[activeIndex]
      if (command) runCommand(command)
    } else if (e.key === 'Escape') {
      e.preventDefault()
      close()
    }
  }

  let lastCategory: string | null = null

  return (
    <div className={styles.backdrop} data-visible={isVisible} onClick={close}>
      <div
        className={styles.palette}
        data-visible={isVisible}
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.searchRow}>
          <SearchIcon />
          <input
            ref={inputRef}
            className={styles.input}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setActiveIndex(0)
            }}
            onKeyDown={onKeyDown}
            placeholder="Type a command or search..."
            aria-label="Search commands"
          />
        </div>
        <div className={styles.list} role="listbox" ref={listRef}>
          {filtered.length === 0 && <div className={styles.empty}>No matching commands</div>}
          {filtered.map((command, index) => {
            const showHeader = command.category !== lastCategory
            lastCategory = command.category
            return (
              <div key={command.id}>
                {showHeader && <div className={styles.categoryLabel}>{command.category}</div>}
                <button
                  type="button"
                  data-index={index}
                  data-active={index === activeIndex}
                  className={styles.item}
                  role="option"
                  aria-selected={index === activeIndex}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => runCommand(command)}
                >
                  <span className={styles.label}>{command.label}</span>
                  {command.shortcut && <span className={styles.shortcut}>{command.shortcut}</span>}
                </button>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
