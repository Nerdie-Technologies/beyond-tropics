import Link from 'next/link'
import { HeaderMenu } from '@/components/header-menu'

/** The dark green header for account pages. */
export function AppHeader() {
  return (
    <header className="glass-bar-forest sticky top-0 z-40 text-cream">
      <div className="page-shell flex h-16 items-center justify-between gap-4">
        <Link href="/" className="type-h3">Beyond Tropics</Link>
        <HeaderMenu tone="dark" />
      </div>
    </header>
  )
}
