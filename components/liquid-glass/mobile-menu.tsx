'use client'

import Link from 'next/link'
import { Globe, X } from 'lucide-react'
import { createPortal } from 'react-dom'
import { useEffect, useRef, useState } from 'react'

export type MobileMenuProps = {
  user: { id: string } | null
  profile: { role?: string | null } | null
}

export function MobileMenu({ user, profile }: MobileMenuProps) {
  const [open, setOpen] = useState(false)
  const [mounted, setMounted] = useState(false)
  const overlayRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    const onScroll = () => setOpen(false)
    window.addEventListener('scroll', onScroll)
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (open && overlayRef.current && !overlayRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [open])

  const toggle = () => setOpen((v) => !v)

  const menuContent = open && (
    <div
      ref={overlayRef}
      className="fixed top-4 right-4 z-[9999] w-72 max-h-[60vh] overflow-y-auto rounded-2xl bg-[#F2ECD8]/95 backdrop-blur-[12px] border border-[#D9C79C]/60 shadow-2xl"
      onClick={(event) => {
        if (event.target === event.currentTarget) setOpen(false)
      }}
    >
      <button
        onClick={() => setOpen(false)}
        aria-label="Close menu"
        className="absolute top-4 right-4 p-2 text-[#163A2E] hover:bg-[#163A2E]/20 rounded-md z-10"
      >
        <X className="h-4 w-4" />
      </button>
      <div className="px-4 py-4">
        <nav className="space-y-2">
          <Link
            href="/packages"
            onClick={() => setOpen(false)}
            className="block px-3 py-2 text-sm font-medium text-[#1C2420] hover:bg-[#163A2E]/20 rounded-lg hover:text-[#2E7D5B]"
          >
            Explore tours
          </Link>
          <Link
            href="/auth/signup"
            onClick={() => setOpen(false)}
            className="block px-3 py-2 text-sm font-medium text-[#1C2420] hover:bg-[#163A2E]/20 rounded-lg hover:text-[#2E7D5B]"
          >
            Become a guide
          </Link>
          <Link
            href="/auth/signup"
            onClick={() => setOpen(false)}
            className="block px-3 py-2 text-sm font-medium text-[#1C2420] hover:bg-[#163A2E]/20 rounded-lg hover:text-[#2E7D5B]"
          >
            Register an agency
          </Link>
        </nav>
        <div className="pt-4 border-t border-[#D9C79C]/60 space-y-2">
          {user ? (
            <>
              <Link
                href="/messages"
                onClick={() => setOpen(false)}
                className="block px-3 py-2 text-sm font-medium text-[#1C2420]/75 hover:text-[#163A2E] hover:bg-[#163A2E]/20 rounded-lg"
              >
                Messages
              </Link>
              {profile?.role === 'tour_guide' ? (
                <>
                  <Link
                    href="/dashboard/tour-guide"
                    onClick={() => setOpen(false)}
                    className="block px-3 py-2 text-sm font-medium text-[#F2ECD8] bg-[#163A2E] rounded-lg"
                  >
                    Guide dashboard
                  </Link>
                  <Link
                    href="/dashboard/tour-guide/profile"
                    onClick={() => setOpen(false)}
                    className="block px-3 py-2 text-sm font-medium text-[#1C2420]/75 hover:text-[#163A2E] hover:bg-[#163A2E]/20 rounded-lg"
                  >
                    Profile
                  </Link>
                </>
              ) : profile?.role === 'agency' ? (
                <>
                  <Link
                    href="/dashboard/agency"
                    onClick={() => setOpen(false)}
                    className="block px-3 py-2 text-sm font-medium text-[#F2ECD8] bg-[#163A2E] rounded-lg"
                  >
                    Agency dashboard
                  </Link>
                  <Link
                    href="/dashboard/agency/profile"
                    onClick={() => setOpen(false)}
                    className="block px-3 py-2 text-sm font-medium text-[#1C2420]/75 hover:text-[#163A2E] hover:bg-[#163A2E]/20 rounded-lg"
                  >
                    Profile
                  </Link>
                </>
              ) : profile?.role === 'explorer' ? (
                <>
                  <Link
                    href="/dashboard/explorer"
                    onClick={() => setOpen(false)}
                    className="block px-3 py-2 text-sm font-medium text-[#F2ECD8] bg-[#163A2E] rounded-lg"
                  >
                    Explorer dashboard
                  </Link>
                  <Link
                    href="/dashboard/explorer/profile"
                    onClick={() => setOpen(false)}
                    className="block px-3 py-2 text-sm font-medium text-[#1C2420]/75 hover:text-[#163A2E] hover:bg-[#163A2E]/20 rounded-lg"
                  >
                    Profile
                  </Link>
                </>
              ) : (
                <Link
                  href="/onboarding"
                  onClick={() => setOpen(false)}
                  className="block px-3 py-2 text-sm font-medium text-[#F2ECD8] bg-[#163A2E] rounded-lg"
                >
                  My account
                </Link>
              )}
              <button
                onClick={() => setOpen(false)}
                className="block w-full text-left px-3 py-2 text-sm font-medium text-[#1C2420]/75 hover:text-[#163A2E] hover:bg-[#163A2E]/20 rounded-lg"
              >
                Sign out
              </button>
            </>
          ) : (
            <>
              <Link
                href="/auth/login"
                onClick={() => setOpen(false)}
                className="block px-3 py-2 text-sm font-medium text-[#1C2420] hover:text-[#2E7D5B] hover:bg-[#163A2E]/20 rounded-lg"
              >
                Log in
              </Link>
              <Link
                href="/auth/signup"
                onClick={() => setOpen(false)}
                className="block px-3 py-2 text-sm font-medium text-white bg-[#F0624A] rounded-lg hover:bg-[#d8543e]"
              >
                Sign up
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  )

  return (
    <>
      <button
        onClick={toggle}
        aria-label={open ? 'Close menu' : 'Open menu'}
        className="md:hidden p-2 text-[#163A2E] hover:bg-[#163A2E]/10 rounded-md z-50"
      >
        {open ? <X className="h-5 w-5" /> : <Globe className="h-5 w-5" />}
      </button>
      {mounted && open ? createPortal(menuContent, document.body) : null}
    </>
  )
}
