import Link from 'next/link'
import { GlassCard } from '@/components/liquid-glass'
import { PUBLIC_NAV_LINKS, type NavLink } from '@/components/nav-links'
import { ACCOUNT_PAGES } from '@/lib/account'
import { getHostApproval, getViewer, getViewerProfile } from '@/lib/supabase/session'

const EXPLORE = PUBLIC_NAV_LINKS[0]

/** How a signed-in host is described wherever visitors are invited to join. */
async function getHostLink(): Promise<NavLink | null> {
  const [viewer, profile, approval] = await Promise.all([getViewer(), getViewerProfile(), getHostApproval()])
  const ownPage = ACCOUNT_PAGES[profile?.role ?? '']?.profile?.href
  if (!viewer || !ownPage) return null
  const approved = approval === 'approved'
  if (profile?.role === 'tour_guide') return approved ? { href: `/guides/${viewer.id}`, label: 'I am a verified tour guide' } : { href: ownPage, label: 'Guide verification pending' }
  if (profile?.role === 'agency') return approved ? { href: `/agencies/${viewer.id}`, label: 'I am an approved agency' } : { href: ownPage, label: 'Agency approval pending' }
  return null
}

/**
 * Every menu on the platform, in order:
 * Explore tours, the role's own item, Dashboard, Messages, Profile.
 */
export async function getMenuLinks(): Promise<NavLink[]> {
  if (!(await getViewer())) return PUBLIC_NAV_LINKS
  const [profile, host] = await Promise.all([getViewerProfile(), getHostLink()])
  const pages = ACCOUNT_PAGES[profile?.role ?? '']
  if (!pages) return [EXPLORE, { href: '/onboarding', label: 'Finish signing up' }]
  const roleItem = profile?.role === 'explorer' ? { href: '/dashboard/explorer#guides', label: 'Recommend a guide' } : host
  return [
    EXPLORE,
    ...(roleItem ? [roleItem] : []),
    { href: pages.dashboard.href, label: 'Dashboard' },
    { href: '/messages', label: 'Messages' },
    ...(pages.profile ? [{ href: pages.profile.href, label: 'Profile' }] : []),
  ]
}

/** The homepage invitation to host tours. */
export async function HostInvitation() {
  const viewer = await getViewer()
  const host = viewer ? await getHostLink() : null
  // Guests cannot host with the same account, so there is nothing to offer.
  if (viewer && !host) return null
  const profile = viewer ? await getViewerProfile() : null
  const dashboard = ACCOUNT_PAGES[profile?.role ?? '']?.dashboard

  return (
    <section className="bg-sand-line/25">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <GlassCard className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-2xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>{host ? 'Your tours on Beyond Tropics' : 'Host tours of your own'}</h2>
            <p className="mt-2 max-w-md text-sm text-body/70">{host
              ? 'Manage your packages, bookings and earnings from your dashboard.'
              : 'List your packages, manage bookings, and get paid out — once your TG license is verified.'}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href={host?.href ?? '/auth/signup'} className="press rounded-full bg-brand px-6 py-3 font-medium text-cream hover:bg-brand-hover">{host?.label ?? 'Become a guide'}</Link>
            <Link href={host && dashboard ? dashboard.href : '/auth/signup'} className="press rounded-full border border-ink px-6 py-3 font-medium text-ink hover:bg-ink/5">{host && dashboard ? dashboard.label : 'Register as an agency'}</Link>
          </div>
        </GlassCard>
      </div>
    </section>
  )
}

/** The footer's account links. */
export async function FooterAccountLinks({ column }: { column: 'explorers' | 'guides' }) {
  const viewer = await getViewer()
  const links: NavLink[] = !viewer
    ? column === 'explorers'
      ? [{ href: '/auth/signup', label: 'Create an account' }]
      : [{ href: '/auth/signup', label: 'List your tours' }, { href: '/auth/login', label: 'Guide login' }]
    : column === 'explorers'
      ? [{ href: '/messages', label: 'Messages' }]
      : [(await getHostLink()) ?? EXPLORE]
  return links.map((link) => <li key={link.label}><Link href={link.href} className="hover:text-cream">{link.label}</Link></li>)
}
