'use client'

import Link from 'next/link'
import { LogOut, Menu, X } from 'lucide-react'
import { createPortal } from 'react-dom'
import { useEffect, useRef, useState } from 'react'
import * as m from 'motion/react-m'
import { iconButtonClass, type HeaderTone } from '@/components/icon-button'
import type { NavLink } from '@/components/nav-links'
import { NavLinks } from '@/components/nav-links-list'

const SCROLL_TO_CLOSE = 120
const linkClass = 'block rounded-lg px-3 py-2 text-sm font-medium text-body hover:bg-ink/10 hover:text-leaf aria-[current]:bg-good aria-[current]:text-leaf'

/** The header menu on phones and tablets: the same items in the same order. */
export function MobileMenu({ signedIn, links, tone }: { signedIn: boolean; links: NavLink[]; tone: HeaderTone }) {
  const [open, setOpen] = useState(false)
  const overlayRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const close = () => setOpen(false)

  // Close once the page is really scrolled. Taps and the phone's address bar
  // cause tiny scrolls, which must not close the menu under a finger.
  useEffect(() => {
    if (!open) return
    const openedAt = window.scrollY
    const onScroll = () => {
      if (Math.abs(window.scrollY - openedAt) > SCROLL_TO_CLOSE) setOpen(false)
    }
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node
      if (!overlayRef.current?.contains(target) && !triggerRef.current?.contains(target)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      triggerRef.current?.focus()
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('scroll', onScroll)
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(!open)}
        aria-label={open ? 'Close menu' : 'Open menu'}
        aria-expanded={open}
        className={`xl:hidden ${iconButtonClass(tone)}`}
      >
        {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>
      {/* Removed at once on close, with no exit animation: Next.js keeps the
          page we leave alive but hidden, which would freeze the animation and
          bring the menu back, stuck open, on return. */}
      {open && createPortal(
        <m.div
          ref={overlayRef}
          initial={{ opacity: 0, scale: 0.92, y: -8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          className="glass-lens fixed right-4 top-4 z-[9999] max-h-[80vh] w-72 origin-top-right overflow-y-auto rounded-3xl p-4"
        >
          <button type="button" onClick={close} aria-label="Close menu" className="absolute right-4 top-4 z-10 rounded-full p-2 text-ink hover:bg-ink/10">
            <X className="h-4 w-4" />
          </button>
          <nav aria-label="Main" className="space-y-1 pr-10">
            <NavLinks links={links} className={linkClass} onNavigate={close} />
          </nav>
          <div className="mt-3 space-y-1 border-t border-line-soft pt-3">
            {signedIn ? (
              <>
                <NavLinks links={[{ href: '/settings', label: 'Settings' }]} className={linkClass} onNavigate={close} />
                <form action="/auth/logout" method="post">
                  <button type="submit" className={`${linkClass} flex w-full items-center gap-1.5 text-left`}><LogOut className="h-4 w-4" /> Sign out</button>
                </form>
              </>
            ) : (
              <>
                <Link href="/auth/login" onClick={close} className={linkClass}>Log in</Link>
                <Link href="/auth/signup" onClick={close} className="block rounded-lg bg-coral-fill px-3 py-2 text-sm font-medium text-white hover:bg-coral-hover">Sign up</Link>
              </>
            )}
          </div>
        </m.div>,
        document.body,
      )}
    </>
  )
}
