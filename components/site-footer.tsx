import { cacheLife } from 'next/cache'
import Link from 'next/link'
import { Suspense } from 'react'
import { FooterAccountLinks } from '@/components/host-status'

export function SiteFooter() {
  return (
    <footer className="border-t border-leaf/40 bg-forest text-cream">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-3">
        <div>
          <p className="text-lg font-semibold" style={{ fontFamily: 'var(--font-fraunces)' }}>
            Beyond Tropics
          </p>
          <p className="mt-2 max-w-xs text-sm text-cream/70">
            Book tours with verified local guides across Malaysia, or list your own.
          </p>
        </div>

        <div className="text-sm">
          <p className="font-medium text-cream/90">For explorers</p>
          <ul className="mt-3 space-y-2 text-cream/70">
            <li><Link href="/packages" className="hover:text-cream">Explore tours</Link></li>
            <li><Link href="/trails" className="hover:text-cream">Kampung trails</Link></li>
            <li><Link href="/stories" className="hover:text-cream">Trip stories</Link></li>
            <li><Link href="/articles" className="hover:text-cream">Articles &amp; travel tips</Link></li>
            <Suspense><FooterAccountLinks column="explorers" /></Suspense>
          </ul>
        </div>

        <div className="text-sm">
          <p className="font-medium text-cream/90">For tour guides</p>
          <ul className="mt-3 min-h-12 space-y-2 text-cream/70">
            <Suspense><FooterAccountLinks column="guides" /></Suspense>
          </ul>
        </div>
      </div>

      <div className="border-t border-cream/10 px-4 py-4 text-center text-xs text-cream/50 sm:px-6">
        Prices shown in MYR (RM). © <CurrentYear /> Beyond Tropics.
      </div>
    </footer>
  )
}

async function CurrentYear() {
  'use cache'
  cacheLife('days')
  return new Date().getFullYear()
}
