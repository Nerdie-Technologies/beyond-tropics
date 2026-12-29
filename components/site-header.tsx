import Link from 'next/link'
import { Suspense } from 'react'
import { MobileMenu } from '@/components/liquid-glass/mobile-menu'
import { PUBLIC_NAV_LINKS } from '@/components/nav-links'
import { NotificationBell } from '@/components/notification-bell'
import { SettingsLink } from '@/components/settings-link'
import { SignOutButton } from '@/components/sign-out-button'
import { ThemeToggle } from '@/components/theme-toggle'
import { getViewer, getViewerProfile } from '@/lib/supabase/session'

const DASHBOARDS: Record<string, { href: string; label: string }> = {
  tour_guide: { href: '/dashboard/tour-guide', label: 'Guide dashboard' },
  agency: { href: '/dashboard/agency', label: 'Agency dashboard' },
  explorer: { href: '/dashboard/explorer', label: 'Explorer dashboard' },
}

/** Static except for the account controls, which stream in once the session is read. */
export function SiteHeader() {
  return (
    <header className="glass-bar sticky top-0 z-40">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2 text-ink">
          <LogoMark />
          <span className="text-lg font-semibold tracking-tight" style={{ fontFamily: 'var(--font-fraunces)' }}>
            Beyond Tropics
          </span>
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-6 text-sm text-body lg:flex">
          {PUBLIC_NAV_LINKS.map((link) => (
            <Link key={link.label} href={link.href} className="hover:text-leaf">{link.label}</Link>
          ))}
        </nav>

        <div className="flex h-10 items-center gap-1">
          <Suspense fallback={<div className="skeleton h-9 w-28 !rounded-full" />}>
            <AccountControls />
          </Suspense>
        </div>
      </div>
    </header>
  )
}

async function AccountControls() {
  const [viewer, profile] = await Promise.all([getViewer(), getViewerProfile()])
  const dashboard = DASHBOARDS[profile?.role ?? ''] ?? { href: '/onboarding', label: 'My account' }

  return (
    <>
      {viewer ? (
        <>
          <div className="mr-1 hidden items-center gap-4 md:flex">
            <Link href="/messages" className="text-sm font-medium text-body/75 hover:text-ink">Messages</Link>
            <Link href={dashboard.href} className="press rounded-full bg-brand px-4 py-2 text-sm font-medium text-cream hover:bg-brand-hover">{dashboard.label}</Link>
          </div>
          <NotificationBell tone="light" />
          <SettingsLink tone="light" className="hidden md:grid" />
          <SignOutButton className="ml-1 hidden text-body/75 hover:text-ink md:inline-flex" />
        </>
      ) : (
        <>
          <ThemeToggle />
          <Link href="/auth/login" className="mx-2 hidden text-sm font-medium text-body hover:text-leaf sm:block">Log in</Link>
          <Link href="/auth/signup" className="press rounded-full bg-coral-fill px-4 py-2 text-sm font-medium text-white hover:bg-coral-hover">Sign up</Link>
        </>
      )}
      <MobileMenu signedIn={Boolean(viewer)} profile={profile} />
    </>
  )
}

function LogoMark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" className="fill-leaf">
      <path d="M14 25C12 19 8 15 2 13C9 13 13 15 15 19C14 13 15 8 20 4C17 9 16 14 17 18C20 13 24 11 27 12C22 14 19 17 18 21C16 23.5 15 24.5 14 25Z" />
    </svg>
  )
}
