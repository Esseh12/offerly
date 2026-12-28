import { useEffect, useRef, useState, type ReactNode } from 'react'

interface Props {
  trigger: (props: { onClick: () => void; 'aria-expanded': boolean; 'aria-haspopup': 'menu' }) => ReactNode
  children: (close: () => void) => ReactNode
  align?: 'left' | 'right'
  direction?: 'down' | 'up'
}

/** Small dropdown: closes on outside click, Escape, or picking an item. Arrow keys move focus. */
export function Menu({ trigger, children, align = 'right', direction = 'down' }: Props) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const close = () => setOpen(false)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        setOpen(false)
      }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        const items = [...(ref.current?.querySelectorAll<HTMLElement>('.menu-item') ?? [])]
        const i = items.indexOf(document.activeElement as HTMLElement)
        const next = e.key === 'ArrowDown' ? (i + 1) % items.length : (i - 1 + items.length) % items.length
        items[next]?.focus()
      }
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey, true)
    }
  }, [open])

  useEffect(() => {
    if (open) ref.current?.querySelector<HTMLElement>('.menu-item')?.focus()
  }, [open])

  return (
    <div className="menu-anchor" ref={ref}>
      {trigger({ onClick: () => setOpen((o) => !o), 'aria-expanded': open, 'aria-haspopup': 'menu' })}
      {open && (
        <div
          className={`menu ${align === 'left' ? 'menu-left' : ''} ${direction === 'up' ? 'menu-up' : ''}`}
          role="menu"
        >
          {children(close)}
        </div>
      )}
    </div>
  )
}
