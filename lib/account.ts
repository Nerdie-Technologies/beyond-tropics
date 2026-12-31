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

/** The first page after signing in. */
export function landingHref(role: string) {
  const pages = ACCOUNT_PAGES[role]
  return pages?.profile?.href ?? pages?.dashboard.href ?? '/onboarding'
}

/** Where people write to change profile details they cannot edit themselves. */
export const SUPPORT_EMAIL = 'support@beyondtropics.asia'

/** Set while an email change waits for its link, so the link leads back to Settings. */
export const EMAIL_CHANGE_COOKIE = 'bt-email-change'
