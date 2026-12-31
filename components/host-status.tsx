import Link from 'next/link'
import { GlassCard } from '@/components/liquid-glass'
import { PUBLIC_NAV_LINKS, type NavLink } from '@/components/nav-links'
import { ACCOUNT_PAGES } from '@/lib/account'
import { getContentRole, getHostApproval, getViewer, getViewerProfile } from '@/lib/supabase/session'

const EXPLORE = PUBLIC_NAV_LINKS[0]
const WIKI: NavLink = { href: '/wiki', label: 'Travel wiki' }

/** The role's own menu items, between Explore tours and Dashboard. */
function roleMenuItems(role: string | null | undefined, approved: boolean): NavLink[] {
  switch (role) {
    case 'explorer':
      return [{ href: '/trips', label: 'Plan a trip' }, { href: '/groups', label: 'Join a group' }, { href: '/dashboard/explorer#guides', label: 'Recommend a guide' }]
    case 'tour_guide':
      // The travel wiki is for verified tour guides.
      return [{ href: '/trip-requests', label: 'Trip requests' }, { href: '/dashboard/tour-guide/badge', label: 'My badge' }, ...(approved ? [WIKI] : []), { href: '/notes', label: 'My notes' }]
    case 'agency':
      return [{ href: '/trip-requests', label: 'Trip requests' }]
    case 'admin':
      // Administrators look after the wiki.
      return [WIKI]
    default:
      return []
  }
}

/**
 * Every menu on the platform, in order:
 * Explore tours, the role's own items, Dashboard, Profile, Messages.
 */
export async function getMenuLinks(): Promise<NavLink[]> {
  if (!(await getViewer())) return PUBLIC_NAV_LINKS
  const [profile, approval, contentRole] = await Promise.all([getViewerProfile(), getHostApproval(), getContentRole()])
  const pages = ACCOUNT_PAGES[profile?.role ?? '']
  if (!pages) return [EXPLORE, { href: '/onboarding', label: 'Finish signing up' }]
  return [
    EXPLORE,
    ...roleMenuItems(profile?.role, approval === 'approved'),
    ...(contentRole ? [{ href: '/content', label: 'Content' }] : []),
    { href: pages.dashboard.href, label: 'Dashboard' },
    ...(pages.profile ? [{ href: pages.profile.href, label: 'Profile' }] : []),
    { href: '/messages', label: 'Messages' },
  ]
}

type Invitation = { title: string; body: string; primary: NavLink; secondary: NavLink }

/** What the homepage card says, for visitors and for each kind of account. */
async function getInvitation(): Promise<Invitation> {
  const viewer = await getViewer()
  if (!viewer) {
    return {
      title: 'Explore Malaysia with the people who know it best',
      body: 'Book tours with verified local guides, plan a trip around what you love, or join as a guide or agency and share your corner of Malaysia with travellers.',
      primary: { href: '/auth/signup', label: 'Join Us' },
      secondary: { href: '/packages', label: 'Explore Tour Packages' },
    }
  }
  const [profile, approval] = await Promise.all([getViewerProfile(), getHostApproval()])
  const pages = ACCOUNT_PAGES[profile?.role ?? '']
  const approved = approval === 'approved'
  switch (profile?.role) {
    case 'explorer':
      return {
        title: 'Where to next?',
        body: 'Plan a trip, ask local guides and agencies for their price, and keep your bookings, chats and trip stories in one place.',
        primary: { href: '/trips', label: 'Plan a trip' },
        secondary: pages?.dashboard ?? EXPLORE,
      }
    case 'tour_guide':
      return approved
        ? {
            title: 'Your work on Beyond Tropics',
            body: 'Answer guests’ trip requests, keep your rates and open dates up to date, and follow your bookings and earnings from your dashboard.',
            primary: { href: '/trip-requests', label: 'See trip requests' },
            secondary: pages?.dashboard ?? EXPLORE,
          }
        : {
            title: 'Your guide verification is under way',
            body: 'We are checking your TG licence. Finish your profile, rates and open dates now, so guests can book you as soon as you are verified.',
            primary: pages?.profile ? { href: pages.profile.href, label: 'Finish my profile' } : EXPLORE,
            secondary: pages?.dashboard ?? EXPLORE,
          }
    case 'agency':
      return approved
        ? {
            title: 'Grow your agency on Beyond Tropics',
            body: 'Add tour packages and kampung trails with photos, bring in local guides, and answer guests’ trip requests.',
            primary: { href: '/dashboard/agency#packages', label: 'Manage tour packages' },
            secondary: { href: '/trip-requests', label: 'See trip requests' },
          }
        : {
            title: 'Your agency approval is under way',
            body: 'Our team is reviewing your agency. Finish your profile and get your first tour packages ready, so they can go live once you are approved.',
            primary: pages?.profile ? { href: pages.profile.href, label: 'Finish agency profile' } : EXPLORE,
            secondary: pages?.dashboard ?? EXPLORE,
          }
    case 'admin':
      return {
        title: 'Keep Beyond Tropics running smoothly',
        body: 'Review guide and agency applications, choose featured tours, and look after the local directory, articles and contact messages.',
        primary: { href: '/admin/review', label: 'Review applications' },
        secondary: pages?.dashboard ?? { href: '/admin', label: 'Administration' },
      }
    default:
      return {
        title: 'Finish setting up your account',
        body: 'Tell us whether you are here to explore, to guide or to run an agency, and we will set up the right tools for you.',
        primary: { href: '/onboarding', label: 'Finish signing up' },
        secondary: { href: '/packages', label: 'Explore Tour Packages' },
      }
  }
}

/** The homepage call to action, worded for visitors and for each kind of account. */
export async function HostInvitation() {
  const { title, body, primary, secondary } = await getInvitation()
  return (
    <section className="bg-sand-line/25">
      <div className="page-shell py-16">
        <GlassCard className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="type-h2 text-ink">{title}</h2>
            <p className="mt-2 max-w-md text-sm text-body/70">{body}</p>
          </div>
          <div className="flex flex-wrap gap-4">
            <Link href={primary.href} className="press rounded-full bg-brand px-6 py-3 font-medium text-cream hover:bg-brand-hover">{primary.label}</Link>
            <Link href={secondary.href} className="press rounded-full border border-ink px-6 py-3 font-medium text-ink hover:bg-ink/5">{secondary.label}</Link>
          </div>
        </GlassCard>
      </div>
    </section>
  )
}

const GUIDE_HELP: NavLink = { href: '/support#tour-guides', label: 'Guide help & verification' }
const AGENCY_HELP: NavLink = { href: '/support#agencies', label: 'Agency help & approval' }

/** The footer links that depend on who is signed in, for one column. */
async function footerLinks(column: 'explorers' | 'guides' | 'agencies'): Promise<NavLink[]> {
  const viewer = await getViewer()
  if (!viewer) {
    if (column === 'explorers') return [{ href: '/auth/signup', label: 'Create an explorer account' }]
    if (column === 'guides') return [{ href: '/auth/signup', label: 'Become a tour guide' }, { href: '/auth/login', label: 'Guide login' }, GUIDE_HELP]
    return [{ href: '/auth/signup', label: 'Register your agency' }, { href: '/auth/login', label: 'Agency login' }, AGENCY_HELP]
  }
  const profile = await getViewerProfile()
  const role = profile?.role
  const pages = ACCOUNT_PAGES[role ?? '']
  if (column === 'explorers') return role === 'explorer' && pages ? [{ href: pages.dashboard.href, label: 'My trips & bookings' }, ...(pages.profile ? [{ href: pages.profile.href, label: 'My profile' }] : []), { href: '/messages', label: 'Messages' }] : []
  if (column === 'guides') {
    if (role !== 'tour_guide' || !pages) return [{ href: '/free-today', label: 'Meet guides free today' }, GUIDE_HELP]
    const approved = (await getHostApproval()) === 'approved'
    return [pages.dashboard, ...(pages.profile ? [{ href: pages.profile.href, label: 'My profile' }] : []), { href: '/trip-requests', label: 'Trip requests' }, { href: '/dashboard/tour-guide/badge', label: 'My guide badge' }, ...(approved ? [WIKI] : []), { href: '/notes', label: 'My notes' }, { href: '/messages', label: 'Messages' }]
  }
  if (role !== 'agency' || !pages) return [AGENCY_HELP]
  return [pages.dashboard, ...(pages.profile ? [{ href: pages.profile.href, label: 'Agency profile' }] : []), { href: '/dashboard/agency#packages', label: 'Manage tour packages' }, { href: '/trip-requests', label: 'Trip requests' }, { href: '/messages', label: 'Messages' }]
}

/** The footer's account links. */
export async function FooterAccountLinks({ column }: { column: 'explorers' | 'guides' | 'agencies' }) {
  const links = await footerLinks(column)
  return links.map((link) => <li key={link.label}><Link href={link.href} className="hover:text-cream">{link.label}</Link></li>)
}
