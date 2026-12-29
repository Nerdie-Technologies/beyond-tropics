import Link from 'next/link'
import { Suspense } from 'react'
import { HeaderMenu } from '@/components/header-menu'
import type { HeaderTone } from '@/components/icon-button'

/**
 * The public header. Static except for the menu, which depends on the visitor.
 * `dark` is for pages that open with full-bleed artwork.
 */
export function SiteHeader({ tone = 'light' }: { tone?: HeaderTone }) {
  const dark = tone === 'dark'
  return (
    <header className={`sticky top-0 z-40 ${dark ? 'glass-bar-forest text-cream' : 'glass-bar'}`}>
      <div className="page-shell flex h-16 items-center justify-between gap-4">
        <Link href="/" className={`flex items-center gap-2 ${dark ? 'text-cream' : 'text-ink'}`}>
          <LogoMark className={dark ? 'fill-cream' : 'fill-leaf'} />
          <span className="type-h3 whitespace-nowrap max-sm:text-base">Beyond Tropics</span>
        </Link>
        <Suspense fallback={<div className="skeleton h-10 w-28 !rounded-full" />}>
          <HeaderMenu tone={tone} />
        </Suspense>
      </div>
    </header>
  )
}

function LogoMark({ className }: { className: string }) {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" className={className}>
      <path d="M14 25C12 19 8 15 2 13C9 13 13 15 15 19C14 13 15 8 20 4C17 9 16 14 17 18C20 13 24 11 27 12C22 14 19 17 18 21C16 23.5 15 24.5 14 25Z" />
    </svg>
  )
}
