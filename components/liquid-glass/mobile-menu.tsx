'use client'

import Link from 'next/link'
import { Globe, LogOut, X } from 'lucide-react'
import { createPortal } from 'react-dom'
import { useEffect, useRef, useState } from 'react'
import { PUBLIC_NAV_LINKS, type NavLink } from '@/components/nav-links'

export type MobileMenuLink = NavLink

export type MobileMenuProps = {
  /** The signed-in user, if any. Either this or `signedIn` marks the visitor as signed in. */
  user?: { id: string } | null
  /** The signed-in user's profile; its role picks the dashboard and profile links. */
  profile?: { role?: string | null } | null
  /** Use where the page already knows the visitor is signed in but has no user object. */
  signedIn?: boolean
  /** The page's own navigation links. Defaults to the public site navigation. */
  links?: MobileMenuLink[]
  /** `dark` for the dark green dashboard headers, `light` (default) for the cream site header. */
  tone?: 'light' | 'dark'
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

const linkClass = 'block px-3 py-2 text-sm font-medium text-[#1C2420] hover:bg-[#163A2E]/20 rounded-lg hover:text-[#2E7D5B]'
const accountLinkClass = 'block px-3 py-2 text-sm font-medium text-[#1C2420]/75 hover:text-[#163A2E] hover:bg-[#163A2E]/20 rounded-lg'
const primaryLinkClass = 'block px-3 py-2 text-sm font-medium text-[#F2ECD8] bg-[#163A2E] rounded-lg'

/**
 * The landing page's mobile menu, shared by every page header on the
 * platform. It shows below the `md` breakpoint only.
 */
export function MobileMenu({ user, profile, signedIn, links = PUBLIC_NAV_LINKS, tone = 'light' }: MobileMenuProps) {
  const [open, setOpen] = useState(false)
  const overlayRef = useRef<HTMLDivElement>(null)
  const isSignedIn = signedIn ?? Boolean(user)

  useEffect(() => {
    const onScroll = () => setOpen(false)
    window.addEventListener('scroll', onScroll)
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (!open) return
    const onClick = (event: MouseEvent) => {
      if (overlayRef.current && !overlayRef.current.contains(event.target as Node)) setOpen(false)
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
    <div
      ref={overlayRef}
      className="fixed top-4 right-4 z-[9999] w-72 max-h-[60vh] overflow-y-auto rounded-2xl bg-[#F2ECD8]/95 backdrop-blur-[12px] border border-[#D9C79C]/60 shadow-2xl"
    >
      <button
        type="button"
        onClick={close}
        aria-label="Close menu"
        className="absolute top-4 right-4 p-2 text-[#163A2E] hover:bg-[#163A2E]/20 rounded-md z-10"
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
        <div className={`space-y-2 ${links.length > 0 ? 'pt-4 border-t border-[#D9C79C]/60' : 'pr-10'}`}>
          {isSignedIn ? (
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
              <form action="/auth/logout" method="post">
                <button type="submit" className={`${accountLinkClass} inline-flex w-full items-center gap-1.5 text-left`}>
                  <LogOut className="h-4 w-4" /> Sign out
                </button>
              </form>
            </>
          ) : (
            <>
              <Link href="/auth/login" onClick={close} className="block px-3 py-2 text-sm font-medium text-[#1C2420] hover:text-[#2E7D5B] hover:bg-[#163A2E]/20 rounded-lg">
                Log in
              </Link>
              <Link href="/auth/signup" onClick={close} className="block px-3 py-2 text-sm font-medium text-white bg-[#F0624A] rounded-lg hover:bg-[#d8543e]">
                Sign up
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  )

  const triggerTone = tone === 'dark'
    ? 'text-[#F2ECD8] hover:bg-white/10'
    : 'text-[#163A2E] hover:bg-[#163A2E]/10'

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={open ? 'Close menu' : 'Open menu'}
        aria-expanded={open}
        className={`md:hidden p-2 rounded-md z-50 ${triggerTone}`}
      >
        {open ? <X className="h-5 w-5" /> : <Globe className="h-5 w-5" />}
      </button>
      {open ? createPortal(menuContent, document.body) : null}
    </>
  )
}
