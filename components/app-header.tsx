import Link from 'next/link'
import { HeaderMenu } from '@/components/header-menu'

/** The dark green header for account pages. */
export function AppHeader() {
  return (
    <header className="glass-bar-forest sticky top-0 z-40 text-cream">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="text-lg font-semibold" style={{ fontFamily: 'var(--font-fraunces)' }}>Beyond Tropics</Link>
        <HeaderMenu tone="dark" />
      </div>
    </header>
  )
}
