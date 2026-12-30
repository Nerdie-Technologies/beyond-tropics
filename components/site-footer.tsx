import { cacheLife } from 'next/cache'
import Link from 'next/link'
import { Suspense, type ReactNode } from 'react'
import { FooterAccountLinks } from '@/components/host-status'

const EXPLORER_LINKS = [
  { href: '/packages', label: 'Explore tour packages' },
  { href: '/free-today', label: 'Guides free today' },
  { href: '/trips', label: 'Plan a trip' },
  { href: '/trails', label: 'Kampung trails' },
  { href: '/stories', label: 'Trip stories' },
  { href: '/directory', label: 'Local businesses' },
  { href: '/articles', label: 'Articles & travel tips' },
  { href: '/wiki', label: 'Travel wiki' },
]

const HELP_LINKS = [
  { href: '/terms', label: 'Terms of Use' },
  { href: '/privacy', label: 'Privacy Policy' },
  { href: '/contact', label: 'Contact' },
  { href: '/support', label: 'Support' },
]

export function SiteFooter() {
  return (
    <footer className="border-t border-leaf/40 bg-forest text-cream">
      <div className="page-shell grid grid-cols-2 gap-x-6 gap-y-10 py-12 text-sm md:grid-cols-4">
        <FooterColumn title="For explorers">
          {EXPLORER_LINKS.map((link) => <FooterLink key={link.href} {...link} />)}
          <Suspense><FooterAccountLinks column="explorers" /></Suspense>
        </FooterColumn>

        <FooterColumn title="For tour guides">
          <Suspense><FooterAccountLinks column="guides" /></Suspense>
        </FooterColumn>

        <FooterColumn title="For agents & agencies">
          <Suspense><FooterAccountLinks column="agencies" /></Suspense>
        </FooterColumn>

        <FooterColumn title="Help & legal">
          {HELP_LINKS.map((link) => <FooterLink key={link.href} {...link} />)}
        </FooterColumn>
      </div>

      <div className="border-t border-cream/10 px-4 py-4 text-center text-xs text-cream/50 sm:px-6">
        Prices shown in MYR (RM). © <CurrentYear /> Beyond Tropics.
      </div>
    </footer>
  )
}

function FooterColumn({ title, children }: { title: string; children: ReactNode }) {
  return (
    <nav aria-label={title}>
      <p className="font-medium text-cream/90">{title}</p>
      <ul className="mt-4 min-h-12 space-y-2 text-cream/70">{children}</ul>
    </nav>
  )
}

function FooterLink({ href, label }: { href: string; label: string }) {
  return <li><Link href={href} className="hover:text-cream">{label}</Link></li>
}

async function CurrentYear() {
  'use cache'
  cacheLife('days')
  return new Date().getFullYear()
}
