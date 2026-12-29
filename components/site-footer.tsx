import { cacheLife } from 'next/cache'
import Link from 'next/link'

export async function SiteFooter() {
  'use cache'
  cacheLife('days') // The copyright year is the only thing that changes.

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
            <li><Link href="/auth/signup" className="hover:text-cream">Create an account</Link></li>
          </ul>
        </div>

        <div className="text-sm">
          <p className="font-medium text-cream/90">For tour guides</p>
          <ul className="mt-3 space-y-2 text-cream/70">
            <li><Link href="/auth/signup" className="hover:text-cream">List your tours</Link></li>
            <li><Link href="/auth/login" className="hover:text-cream">Guide login</Link></li>
          </ul>
        </div>
      </div>

      <div className="border-t border-cream/10 px-4 py-4 text-center text-xs text-cream/50 sm:px-6">
        Prices shown in MYR (RM). © {new Date().getFullYear()} Beyond Tropics.
      </div>
    </footer>
  )
}
