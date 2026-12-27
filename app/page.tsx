import Link from 'next/link'
import { ShieldCheck, Lock, Sparkles } from 'lucide-react'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { TropicalMotif } from '@/components/tropical-motif'
import { PackageCard } from '@/components/package-card'
import { getFeaturedPackages } from '@/lib/supabase/queries'

export const instant = false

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

export default async function HomePage() {
  const featured = await getFeaturedPackages(6)

  return (
    <div className="min-h-screen bg-[#F2ECD8] text-[#1C2420]">
      <SiteHeader />

      {/* Hero */}
      <section className="bg-[#163A2E] text-[#F2ECD8]">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 md:grid-cols-[1.2fr_0.8fr] md:py-24">
          <div>
            <h1
              className="max-w-lg text-4xl leading-[1.05] sm:text-5xl"
              style={{ fontFamily: 'var(--font-fraunces)' }}
            >
              See Malaysia the way locals actually see it
            </h1>
            <p className="mt-5 max-w-md text-[#F2ECD8]/80">
              Book tours led by verified local guides — from street-food crawls in Penang to
              kampung hikes in Pahang.
            </p>

            <form
              action="/packages"
              className="mt-8 flex max-w-xl flex-col gap-2 rounded-lg border border-[#F2ECD8]/15 bg-[#F2ECD8]/5 p-2 sm:flex-row"
            >
              <input
                name="q"
                type="text"
                placeholder="Search a destination or activity"
                className="flex-1 rounded-md border-0 bg-[#F2ECD8] px-4 py-2.5 text-[#1C2420] placeholder:text-[#1C2420]/50 focus:outline-none focus:ring-2 focus:ring-[#F0624A]"
              />
              <button
                type="submit"
                className="rounded-md bg-[#F0624A] px-6 py-2.5 font-medium text-white hover:bg-[#d8543e]"
              >
                Search tours
              </button>
            </form>
          </div>

          <div className="hidden items-center justify-center md:flex">
            <TropicalMotif className="h-64 w-64" />
          </div>
        </div>
      </section>

      {/* Value props */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="grid gap-8 divide-y divide-[#D9C79C]/60 sm:grid-cols-3 sm:divide-y-0 sm:divide-x">
          {VALUE_PROPS.map(({ icon: Icon, title, body }) => (
            <div key={title} className="flex flex-col gap-2 pt-6 first:pt-0 sm:pt-0 sm:px-6 sm:first:pl-0">
              <Icon className="h-5 w-5 text-[#2E7D5B]" />
              <p className="font-medium text-[#163A2E]">{title}</p>
              <p className="text-sm text-[#1C2420]/70">{body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Featured packages */}
      <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        <div className="mb-6 flex items-end justify-between">
          <h2 className="text-2xl font-semibold text-[#163A2E]" style={{ fontFamily: 'var(--font-fraunces)' }}>
            Featured tours
          </h2>
          <Link href="/packages" className="text-sm font-medium text-[#2E7D5B] hover:underline">
            See all tours
          </Link>
        </div>

        {featured.length > 0 ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((pkg) => (
              <PackageCard key={pkg.id} pkg={pkg} />
            ))}
          </div>
        ) : (
          <p className="rounded-lg border border-dashed border-[#D9C79C] p-8 text-center text-sm text-[#1C2420]/60">
            No tours are listed yet. Once a verified guide publishes a package, it shows up here.
          </p>
        )}
      </section>

      {/* Guide CTA */}
      <section className="bg-[#D9C79C]/30">
        <div className="mx-auto flex max-w-6xl flex-col items-start gap-4 px-4 py-14 sm:px-6 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-2xl font-semibold text-[#163A2E]" style={{ fontFamily: 'var(--font-fraunces)' }}>
              Host tours of your own
            </h2>
            <p className="mt-2 max-w-md text-sm text-[#1C2420]/70">
              List your packages, manage bookings, and get paid out — once your TG license is verified.
            </p>
          </div>
          <Link
            href="/auth/signup"
            className="rounded-md bg-[#163A2E] px-6 py-3 font-medium text-[#F2ECD8] hover:bg-[#2E7D5B]"
          >
            Become a guide
          </Link>
        </div>
      </section>

      <SiteFooter />
    </div>
  )
}
