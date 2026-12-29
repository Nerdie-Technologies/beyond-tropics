import Link from 'next/link'
import { Suspense } from 'react'
import { ShieldCheck, Lock, Sparkles } from 'lucide-react'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { TropicalMotif } from '@/components/tropical-motif'
import { PackageCard } from '@/components/package-card'
import { PackageCarousel } from '@/components/package-carousel'
import { getFeaturedPackages } from '@/lib/supabase/queries'
import { PackageSearch } from '@/components/package-search'
import { GlassCard } from '@/components/liquid-glass'

const VALUE_PROPS = [
  {
    icon: ShieldCheck,
    title: 'Verified guides',
    body: 'Every host is checked against their official TG license before they can list a tour.',
  },
  {
    icon: Lock,
    title: 'Secure payments',
    body: 'Pay by card, FPX, GrabPay, or Touch \u2019n Go — your booking is protected either way.',
  },
  {
    icon: Sparkles,
    title: 'AI itinerary planning',
    body: 'Describe the trip you want and get a draft itinerary to send straight to a guide.',
  },
]

export default function HomePage() {
  return (
    <div className="min-h-screen bg-sand text-body">
      <SiteHeader />

      {/* Hero */}
      <section className="bg-forest text-cream">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 md:grid-cols-[1.2fr_0.8fr] md:py-24">
          <div>
            <h1
              className="max-w-lg text-4xl leading-[1.05] sm:text-5xl"
              style={{ fontFamily: 'var(--font-fraunces)' }}
            >
              See Malaysia the way locals actually see it
            </h1>
            <p className="mt-5 max-w-md text-cream/90">
              Book tours led by verified local guides — from street-food crawls in Penang to
              kampung hikes in Pahang.
            </p>

            <PackageSearch />
          </div>

          <div className="hidden items-center justify-center md:flex">
            <TropicalMotif className="h-64 w-64" />
          </div>
        </div>
      </section>

      {/* Value props */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="grid gap-5 sm:grid-cols-3">
          {VALUE_PROPS.map(({ icon: Icon, title, body }) => (
            <GlassCard key={title} className="p-6 flex flex-col gap-2">
              <Icon className="h-5 w-5 text-leaf" />
              <p className="font-medium text-ink">{title}</p>
              <p className="text-sm text-body/70">{body}</p>
            </GlassCard>
          ))}
        </div>
      </section>

      {/* Featured packages */}
      <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        <Suspense fallback={<div className="skeleton h-[32rem]" />}>
          <FeaturedTours />
        </Suspense>
      </section>

      {/* Guide CTA */}
      <section className="bg-sand-line/25">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <GlassCard className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-6">
            <div>
              <h2 className="text-2xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>
                Host tours of your own
              </h2>
              <p className="mt-2 max-w-md text-sm text-body/70">
                List your packages, manage bookings, and get paid out — once your TG license is verified.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href="/auth/signup" className="press rounded-full bg-brand px-6 py-3 font-medium text-cream hover:bg-brand-hover">Become a guide</Link>
              <Link href="/auth/signup" className="press rounded-full border border-ink px-6 py-3 font-medium text-ink hover:bg-ink/5">Register as an agency</Link>
            </div>
          </GlassCard>
        </div>
      </section>

      <SiteFooter />
    </div>
  )
}

async function FeaturedTours() {
  const featured = await getFeaturedPackages(6)
  return (
    <PackageCarousel
      title="Featured tours"
      subtitle={featured.length > 0 ? 'The newest trips from verified local hosts' : undefined}
      showAllLink="/packages"
      emptyState={
        <div className="px-5 py-8 text-center">
          <p className="rounded-lg border border-dashed border-sand-line p-8 text-center text-sm text-body/60 inline-block">
            No tours are listed yet. Once a verified guide publishes a package, it shows up here.
          </p>
        </div>
      }
    >
      {featured.map((pkg) => <PackageCard key={pkg.id} pkg={pkg} />)}
    </PackageCarousel>
  )
}
