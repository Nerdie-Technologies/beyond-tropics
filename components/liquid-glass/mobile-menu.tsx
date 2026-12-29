'use client'

import Link from 'next/link'
import { LogOut, Menu, X } from 'lucide-react'
import { createPortal } from 'react-dom'
import { useEffect, useRef, useState } from 'react'
import { AnimatePresence } from 'motion/react'
import * as m from 'motion/react-m'
import { iconButtonClass, type HeaderTone } from '@/components/icon-button'
import { PUBLIC_NAV_LINKS, type NavLink } from '@/components/nav-links'

export type MobileMenuLink = NavLink

export type MobileMenuProps = {
  /** The signed-in user's profile; its role picks the dashboard and profile links. */
  profile?: { role?: string | null } | null
  signedIn: boolean
  /** The page's own navigation links. Defaults to the public site navigation. */
  links?: MobileMenuLink[]
  /** `dark` for the dark green dashboard headers, `light` (default) for the cream site header. */
  tone?: HeaderTone
}

const ACCOUNT_LINKS: Record<string, { dashboard: MobileMenuLink; profile: MobileMenuLink }> = {
  tour_guide: {
    dashboard: { href: '/dashboard/tour-guide', label: 'Guide dashboard' },
    profile: { href: '/dashboard/tour-guide/profile', label: 'Profile' },
  },
  agency: {
    dashboard: { href: '/dashboard/agency', label: 'Agency dashboard' },
    profile: { href: '/dashboard/agency/profile', label: 'Profile' },
  },
  explorer: {
    dashboard: { href: '/dashboard/explorer', label: 'Explorer dashboard' },
    profile: { href: '/dashboard/explorer/profile', label: 'Profile' },
  },
}

const linkClass = 'block px-3 py-2 text-sm font-medium text-body hover:bg-ink/10 rounded-lg hover:text-leaf'
const accountLinkClass = 'block px-3 py-2 text-sm font-medium text-body/75 hover:text-ink hover:bg-ink/10 rounded-lg'
const primaryLinkClass = 'block px-3 py-2 text-sm font-medium text-cream bg-brand rounded-lg'

/**
 * The landing page's mobile menu, shared by every page header on the
 * platform. It shows below the `md` breakpoint only.
 */
export function MobileMenu({ profile, signedIn, links = PUBLIC_NAV_LINKS, tone = 'light' }: MobileMenuProps) {
  const [open, setOpen] = useState(false)
  const overlayRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  // The portal needs document.body, so it is first rendered when first opened.
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    const onScroll = () => setOpen(false)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (!open) return
    const onClick = (event: MouseEvent) => {
      const target = event.target as Node
      if (!overlayRef.current?.contains(target) && !triggerRef.current?.contains(target)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onClick)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const close = () => setOpen(false)
  const pageHrefs = new Set(links.map((link) => link.href))
  const account = profile?.role ? ACCOUNT_LINKS[profile.role] : undefined

  const menuContent = (
    <m.div
      ref={overlayRef}
      initial={{ opacity: 0, scale: 0.92, y: -8 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96, y: -4, transition: { duration: 0.12 } }}
      className="glass-lens fixed right-4 top-4 z-[9999] max-h-[80vh] w-72 origin-top-right overflow-y-auto rounded-3xl"
    >
      <button
        type="button"
        onClick={close}
        aria-label="Close menu"
        className="absolute top-4 right-4 p-2 text-ink hover:bg-ink/10 rounded-full z-10"
      >
        <X className="h-4 w-4" />
      </button>
      <div className="px-4 py-4">
        {links.length > 0 && (
          <nav className="space-y-2">
            {links.map((link, i) => (
              <Link key={`${link.href}-${link.label}-${i}`} href={link.href} onClick={close} className={linkClass}>
                {link.label}
              </Link>
            ))}
          </nav>
        )}
        <div className={`space-y-2 ${links.length > 0 ? 'pt-4 border-t border-sand-line/60' : 'pr-10'}`}>
          {signedIn ? (
            <>
              {!pageHrefs.has('/messages') && (
                <Link href="/messages" onClick={close} className={accountLinkClass}>Messages</Link>
              )}
              {account ? (
                <>
                  {!pageHrefs.has(account.dashboard.href) && (
                    <Link href={account.dashboard.href} onClick={close} className={primaryLinkClass}>{account.dashboard.label}</Link>
                  )}
                  {!pageHrefs.has(account.profile.href) && (
                    <Link href={account.profile.href} onClick={close} className={accountLinkClass}>{account.profile.label}</Link>
                  )}
                </>
              ) : (
                <Link href="/onboarding" onClick={close} className={primaryLinkClass}>My account</Link>
              )}
              <Link href="/settings" onClick={close} className={accountLinkClass}>Settings</Link>
              <form action="/auth/logout" method="post">
                <button type="submit" className={`${accountLinkClass} inline-flex w-full items-center gap-1.5 text-left`}>
                  <LogOut className="h-4 w-4" /> Sign out
                </button>
              </form>
            </>
          ) : (
            <>
              <Link href="/auth/login" onClick={close} className="block px-3 py-2 text-sm font-medium text-body hover:text-leaf hover:bg-ink/10 rounded-lg">
                Log in
              </Link>
              <Link href="/auth/signup" onClick={close} className="block px-3 py-2 text-sm font-medium text-white bg-coral-fill rounded-lg hover:bg-coral-hover">
                Sign up
              </Link>
            </>
          )}
        </div>
      </div>
    </m.div>
  )

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => {
          setMounted(true)
          setOpen((value) => !value)
        }}
        aria-label={open ? 'Close menu' : 'Open menu'}
        aria-expanded={open}
        className={`md:hidden ${iconButtonClass(tone)}`}
      >
        {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>
      {mounted && createPortal(<AnimatePresence>{open && menuContent}</AnimatePresence>, document.body)}
    </>
  )
}
