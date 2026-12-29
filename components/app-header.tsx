import Link from 'next/link'
import { MobileMenu, type MobileMenuLink } from '@/components/liquid-glass/mobile-menu'
import { NotificationBell } from '@/components/notification-bell'
import { SettingsLink } from '@/components/settings-link'
import { SignOutButton } from '@/components/sign-out-button'

const WIDTHS = { sm: 'max-w-4xl', md: 'max-w-5xl', lg: 'max-w-7xl' }

/** The dark green header used by every signed-in workspace. */
export function AppHeader({ role, label, links = [], width = 'lg', signedIn = true }: {
  role?: string | null
  /** Short workspace name shown beside the links. */
  label?: string
  links?: MobileMenuLink[]
  width?: keyof typeof WIDTHS
  signedIn?: boolean
}) {
  return (
    <header className="glass-bar-forest sticky top-0 z-40 text-cream">
      <div className={`mx-auto flex ${WIDTHS[width]} items-center justify-between gap-4 px-4 py-3 sm:px-6`}>
        <Link href="/" className="text-lg font-semibold" style={{ fontFamily: 'var(--font-fraunces)' }}>Beyond Tropics</Link>
        <div className="flex items-center gap-1">
          <nav aria-label="Main" className="mr-2 hidden items-center gap-5 md:flex">
            {label && <span className="text-sm text-cream/70">{label}</span>}
            {links.map((link) => <Link key={link.href} href={link.href} className="text-sm text-cream hover:text-white">{link.label}</Link>)}
          </nav>
          {signedIn && <>
            <NotificationBell tone="dark" />
            <SettingsLink tone="dark" className="hidden md:grid" />
            <SignOutButton className="ml-2 hidden text-cream hover:text-white md:inline-flex" />
          </>}
          <MobileMenu signedIn={signedIn} profile={{ role }} tone="dark" links={links} />
        </div>
      </div>
    </header>
  )
}
