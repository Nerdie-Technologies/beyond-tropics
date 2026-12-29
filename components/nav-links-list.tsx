'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { NavLink } from '@/components/nav-links'

/** Menu links, with the current page marked. */
export function NavLinks({ links, className, onNavigate }: { links: NavLink[]; className: string; onNavigate?: () => void }) {
  const pathname = usePathname()
  return links.map((link) => (
    <Link key={link.label} href={link.href} onClick={onNavigate} aria-current={link.href === pathname ? 'page' : undefined} className={className}>{link.label}</Link>
  ))
}
