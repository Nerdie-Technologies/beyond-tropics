'use client'

import { X } from 'lucide-react'
import { AnimatePresence } from 'motion/react'
import * as m from 'motion/react-m'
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
  }, [open])

  // Leaving the page hides it without unmounting, so close here or the popup
  // would still be open on return.
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })
  useEffect(() => {
    const dialog = dialogRef.current
    return () => {
      if (!dialog?.open) return
      dialog.close()
      onCloseRef.current()
    }
  }, [])

  return (
    <dialog
      ref={dialogRef}
      onClose={() => { if (open) onClose() }}
      onCancel={(event) => {
        // Let the exit animation finish before the dialog closes.
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        // A click on the backdrop lands on the <dialog> itself.
        if (event.target === event.currentTarget) onClose()
      }}
      aria-label={title}
      className={`m-auto w-[min(92vw,560px)] max-h-[88vh] overflow-visible bg-transparent p-0 text-body backdrop:bg-black/50 ${className}`}
    >
      <AnimatePresence onExitComplete={() => dialogRef.current?.close()}>
        {open && (
          <m.div
            key="panel"
            initial={{ opacity: 0, scale: 0.95, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8, transition: { duration: 0.14 } }}
            className="glass-panel flex max-h-[88vh] flex-col overflow-hidden"
          >
            <div className="flex items-start justify-between gap-3 border-b border-line-soft px-5 py-4">
              <div className="min-w-0">
                {eyebrow && <p className="text-xs font-semibold uppercase text-clay">{eyebrow}</p>}
                <h2 className="mt-1 text-xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>{title}</h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="grid h-8 w-8 shrink-0 place-items-center text-quiet hover:bg-inset rounded-full press"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="overflow-y-auto px-5 py-4">{children}</div>
            {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line-soft px-5 py-4">{footer}</div>}
          </m.div>
        )}
      </AnimatePresence>
    </dialog>
  )
}
