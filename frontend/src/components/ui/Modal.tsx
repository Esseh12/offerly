import { useEffect, useRef, type ReactNode } from 'react'

interface Props {
  open: boolean
  onClose: () => void
  children: ReactNode
  variant?: 'dialog' | 'sheet'
  className?: string
  label: string
}

/**
 * Native <dialog>: focus trapping, Escape to close and the inert background come from the browser.
 * Clicking the backdrop closes it too.
 */
export function Modal({ open, onClose, children, variant = 'dialog', className = '', label }: Props) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (open && !el.open) el.showModal()
    if (!open && el.open) el.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-label={label}
      className={`${variant} ${className}`}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onMouseDown={(e) => {
        if (e.target === ref.current) onClose()
      }}
    >
      {open && children}
    </dialog>
  )
}
