import Link from 'next/link'
import { Suspense } from 'react'
import { CalendarCheck, Camera, HandCoins, House, ShieldCheck, Sparkles, Store } from 'lucide-react'
import { SiteHeader } from '@/components/site-header'
import { HostInvitation } from '@/components/host-status'
import { SiteFooter } from '@/components/site-footer'
import { HeroScene } from '@/components/hero-scene'
import { PackageCard } from '@/components/package-card'
import { PackageCarousel } from '@/components/package-carousel'
import { getFeaturedPackages } from '@/lib/supabase/queries'
import { PackageSearch } from '@/components/package-search'
import { GlassCard } from '@/components/liquid-glass'

const VALUE_PROPS = [
  {
    icon: ShieldCheck,
    title: 'Verified guides',
    body: 'Every host is checked against their official TG license before guests can book them.',
  },
  {
    icon: HandCoins,
    title: 'Offers from locals',
    body: 'Say what you want to do. Guides and agencies send you their price, and you choose.',
  },
  {
    icon: Sparkles,
    title: 'Trip planning',
    body: 'Describe your trip and build a plan around tours you can book and guides who are free.',
  },
]

const QUICK_LINKS = [
  { href: '/free-today', icon: CalendarCheck, label: 'Guides free today' },
  { href: '/trips', icon: Sparkles, label: 'Plan a trip' },
  { href: '/trails', icon: House, label: 'Kampung trails' },
  { href: '/stories', icon: Camera, label: 'Trip stories' },
  { href: '/directory', icon: Store, label: 'Local businesses' },
]

export default function HomePage() {
  return (
    <div className="min-h-screen text-body">
      <SiteHeader tone="dark" />

      {/* Hero: slides under the header and fills the first screen. */}
      <section className="relative z-10 -mt-16 flex min-h-svh flex-col justify-end bg-forest pt-16 text-cream">
        <div className="absolute inset-0 overflow-hidden">
          <HeroScene className="h-[46%] w-full lg:h-full" />
          <div className="absolute inset-0 bg-linear-to-t from-forest from-55% via-forest/40 via-75% to-transparent lg:bg-linear-to-r lg:from-0% lg:via-50% lg:from-forest/90 lg:via-forest/50 lg:to-transparent" />
        </div>
        <div className="page-shell relative py-12 lg:py-24">
          <h1 className="type-display max-w-[14ch]">See Malaysia the way locals actually see it</h1>
          <p className="type-lead mt-6 max-w-xl text-cream">
            Book tours led by verified local guides — from street-food crawls in Penang to
            kampung hikes in Pahang.
          </p>
          <PackageSearch />
          <div className="mt-6 flex flex-wrap gap-2 text-sm font-medium">
            {QUICK_LINKS.map(({ href, icon: Icon, label }) => (
              <Link key={href} href={href} className="glass-hero press inline-flex h-10 items-center gap-2 rounded-full px-4 hover:bg-white/20"><Icon className="h-4 w-4" /> {label}</Link>
            ))}
          </div>
        </div>
      </section>

      {/* Value props */}
      <section className="page-shell py-16 lg:py-24">
        <div className="grid gap-4 sm:gap-6 md:grid-cols-3">
          {VALUE_PROPS.map(({ icon: Icon, title, body }) => (
            <GlassCard key={title} className="flex flex-col p-6 lg:p-8">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-good text-leaf"><Icon className="h-6 w-6" /></span>
              <h2 className="type-h3 mt-6 text-ink">{title}</h2>
              <p className="mt-2 text-base text-soft">{body}</p>
            </GlassCard>
          ))}
        </div>
      </section>

      {/* Featured packages */}
      <section className="page-shell pb-16 lg:pb-24">
        <Suspense fallback={<div className="skeleton h-[32rem]" />}>
          <FeaturedTours />
        </Suspense>
      </section>

      <Suspense fallback={<div className="h-64 bg-sand-line/25" />}>
        <HostInvitation />
      </Suspense>

      <SiteFooter />
    </div>
  )
}

async function FeaturedTours() {
  const featured = await getFeaturedPackages()
  return (
    <PackageCarousel
      title="Featured tours"
      subtitle={featured.length > 0 ? 'Selected by the Beyond Tropics team' : undefined}
      showAllLink="/packages"
      emptyState={
        <div className="px-4 sm:px-6 py-8 text-center">
          <p className="rounded-lg border border-dashed border-sand-line p-8 text-center text-sm text-body/60 inline-block">
            No tours are listed yet. They will show up here once they have been selected by platform manager
          </p>
        </div>
      }
    >
      {featured.map((pkg) => <PackageCard key={pkg.id} pkg={pkg} />)}
    </PackageCarousel>
  )
}
