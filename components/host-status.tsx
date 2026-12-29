import Link from 'next/link'
import { GlassCard } from '@/components/liquid-glass'
import { PUBLIC_NAV_LINKS, type NavLink } from '@/components/nav-links'
import { ACCOUNT_PAGES } from '@/lib/account'
import { getHostApproval, getViewer, getViewerProfile } from '@/lib/supabase/session'

const EXPLORE = PUBLIC_NAV_LINKS[0]

/** How a signed-in host is described wherever visitors are invited to join. */
async function getHostLink(): Promise<NavLink | null> {
  const [profile, approval] = await Promise.all([getViewerProfile(), getHostApproval()])
  const href = ACCOUNT_PAGES[profile?.role ?? '']?.profile?.href
  if (!href) return null
  if (profile?.role === 'tour_guide') return { href, label: approval === 'approved' ? 'I am a verified tour guide' : 'Guide verification pending' }
  if (profile?.role === 'agency') return { href, label: approval === 'approved' ? 'I am an approved agency' : 'Agency approval pending' }
  return null
}

/** The public links, without invitations to join for people who already have. */
export async function getSiteLinks(): Promise<NavLink[]> {
  if (!(await getViewer())) return PUBLIC_NAV_LINKS
  const host = await getHostLink()
  return host ? [EXPLORE, host] : [EXPLORE]
}

export async function SiteNavLinks() {
  return (await getSiteLinks()).map((link) => <Link key={link.label} href={link.href} className="hover:text-leaf">{link.label}</Link>)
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
