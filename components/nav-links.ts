/** A link shown in a page header and in the shared mobile menu. */
export type NavLink = { href: string; label: string }

/**
 * The public site navigation shown in the landing page header. Kept in a
 * plain (non-client) module so server components such as SiteHeader can
 * read it as well as the client-side MobileMenu.
 */
export const PUBLIC_NAV_LINKS: NavLink[] = [
  { href: '/packages', label: 'Explore tours' },
  { href: '/free-today', label: 'Free today' },
  { href: '/auth/signup', label: 'Become a guide' },
  { href: '/auth/signup', label: 'Register an agency' },
]
