import type { NavLink } from '@/components/nav-links'

/** Where each role's own pages live. Admins have no profile page. */
export const ACCOUNT_PAGES: Record<string, { dashboard: NavLink; profile?: NavLink }> = {
  tour_guide: {
    dashboard: { href: '/dashboard/tour-guide', label: 'Guide dashboard' },
    profile: { href: '/dashboard/tour-guide/profile', label: 'Profile' },
  },
  agency: {
    dashboard: { href: '/dashboard/agency', label: 'Agency dashboard' },
    profile: { href: '/dashboard/agency/profile', label: 'Profile' },
  },
  explorer: {
    dashboard: { href: '/dashboard/explorer', label: 'Explorer dashboard' },
    profile: { href: '/dashboard/explorer/profile', label: 'Profile' },
  },
  admin: { dashboard: { href: '/admin', label: 'Administration' } },
}

/** Accounts that have not picked a role yet still go through onboarding. */
export function dashboardHref(role: string | null | undefined) {
  return ACCOUNT_PAGES[role ?? '']?.dashboard.href ?? '/onboarding'
}

/** The first page after signing in. */
export function landingHref(role: string) {
  const pages = ACCOUNT_PAGES[role]
  return pages?.profile?.href ?? pages?.dashboard.href ?? '/onboarding'
}
