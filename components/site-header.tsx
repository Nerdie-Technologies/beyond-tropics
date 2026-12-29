import Link from 'next/link'
import { Suspense } from 'react'
import { HeaderMenu } from '@/components/header-menu'

/** The public header. Static except for the menu, which depends on the visitor. */
export function SiteHeader() {
  return (
    <header className="glass-bar sticky top-0 z-40">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2 text-ink">
          <LogoMark />
          <span className="text-lg font-semibold tracking-tight" style={{ fontFamily: 'var(--font-fraunces)' }}>Beyond Tropics</span>
        </Link>
        <Suspense fallback={<div className="skeleton h-9 w-28 !rounded-full" />}>
          <HeaderMenu tone="light" />
        </Suspense>
      </div>
    </header>
  )
}

function LogoMark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" className="fill-leaf">
      <path d="M14 25C12 19 8 15 2 13C9 13 13 15 15 19C14 13 15 8 20 4C17 9 16 14 17 18C20 13 24 11 27 12C22 14 19 17 18 21C16 23.5 15 24.5 14 25Z" />
    </svg>
  )
}
