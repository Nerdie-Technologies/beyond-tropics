'use client'

import { X } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'

type ModalProps = {
  open: boolean
  onClose: () => void
  /** Small uppercase label above the title. */
  eyebrow?: string
  title: string
  children: ReactNode
  /** Buttons or links pinned to the bottom of the modal. */
  footer?: ReactNode
  className?: string
}

/**
 * A popup dialog built on the native <dialog> element, so it sits above
 * every other layer (including scroll containers such as the package
 * carousel), traps focus and closes on Escape without extra code.
 */
export function Modal({ open, onClose, eyebrow, title, children, footer, className = '' }: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(event) => {
        // A click on the backdrop lands on the <dialog> itself.
        if (event.target === event.currentTarget) onClose()
      }}
      aria-label={title}
      className={`m-auto w-[min(92vw,560px)] max-h-[88vh] overflow-hidden border border-[#CFCFC4] bg-white p-0 text-[#202B25] shadow-2xl backdrop:bg-[#163A2E]/45 backdrop:backdrop-blur-[2px] ${className}`}
    >
      {open && (
        <div className="flex max-h-[88vh] flex-col">
          <div className="flex items-start justify-between gap-3 border-b border-[#E1E0D9] px-5 py-4">
            <div className="min-w-0">
              {eyebrow && <p className="text-xs font-semibold uppercase text-[#A25D49]">{eyebrow}</p>}
              <h2 className="mt-1 text-xl font-semibold text-[#163A2E]" style={{ fontFamily: 'var(--font-fraunces)' }}>{title}</h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="grid h-8 w-8 shrink-0 place-items-center text-[#657067] hover:bg-[#F2F2ED]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="overflow-y-auto px-5 py-4">{children}</div>
          {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-[#E5E3DC] px-5 py-4">{footer}</div>}
        </div>
      )}
    </dialog>
  )
}
