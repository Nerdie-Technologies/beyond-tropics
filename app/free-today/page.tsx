import Link from 'next/link'
import { Suspense } from 'react'
import { connection } from 'next/server'
import { Star } from 'lucide-react'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'
import { malaysiaToday } from '@/lib/guide-analytics'
import { formatRate, rateName } from '@/lib/guide-rates'
import { getFreeGuides } from '@/lib/supabase/queries'
import { getViewerProfile } from '@/lib/supabase/session'
import { addDays, formatDay, weekendDates } from '@/lib/trip-dates'

export const metadata = { title: 'Guides free today · Beyond Tropics', description: 'Verified local guides you can book today, tomorrow or this weekend.' }

const PERIODS = { today: 'Today', tomorrow: 'Tomorrow', weekend: 'This weekend' }
type Period = keyof typeof PERIODS
type SearchParams = Promise<{ when?: string | string[] }>

export default function FreeTodayPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="flex min-h-screen flex-col bg-sand text-body">
      <SiteHeader />
      <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
        <h1 className="text-3xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Guides free right now</h1>
        <p className="mt-2 text-sm text-body/70">Verified local guides with an open day. Send a request and they reply with a price.</p>
        <Suspense fallback={<div role="status" aria-label="Loading guides" className="skeleton mt-6 h-72" />}>
          <FreeGuides searchParams={searchParams} />
        </Suspense>
      </div>
      <SiteFooter />
    </div>
  )
}

async function FreeGuides({ searchParams }: { searchParams: SearchParams }) {
  await connection()
  const [{ when }, profile] = await Promise.all([searchParams, getViewerProfile()])
  const period: Period = when === 'tomorrow' || when === 'weekend' ? when : 'today'
  const today = malaysiaToday()
  const dates = period === 'today' ? [today] : period === 'tomorrow' ? [addDays(today, 1)] : weekendDates(today)
  const guides = await getFreeGuides(dates)
  const canRequest = !profile || profile.role === 'explorer'

  return (
    <>
      <nav aria-label="When" className="mt-6 flex flex-wrap gap-2">
        {(Object.keys(PERIODS) as Period[]).map((value) => (
          <Link key={value} href={value === 'today' ? '/free-today' : `/free-today?when=${value}`} aria-current={value === period ? 'true' : undefined} className="press rounded-full border border-line bg-surface px-5 py-2 text-sm font-medium text-body hover:border-leaf aria-[current]:border-leaf aria-[current]:bg-good aria-[current]:text-leaf">{PERIODS[value]}</Link>
        ))}
      </nav>
      {guides.length ? (
        <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {guides.map((guide) => (
            <li key={guide.id} className="glass-card flex flex-col gap-4 p-5">
              <div className="flex items-center gap-3">
                <GuidePicture name={guide.name} src={guide.avatarUrl} />
                <div className="min-w-0">
                  <h2 className="font-medium text-ink"><Link href={`/guides/${guide.id}`} className="hover:underline">{guide.name}</Link></h2>
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-quiet"><Star className="h-3.5 w-3.5 fill-coral text-coral" />{guide.rating.toFixed(1)} ({guide.reviewCount}) · {guide.languages.join(', ') || 'Languages not listed'}</p>
                  <p className="mt-0.5 text-xs font-medium text-leaf">Free {guide.dates.map(formatDay).join(' and ')}</p>
                </div>
              </div>
              {guide.rates.length ? (
                <ul className="space-y-1 text-sm">
                  {guide.rates.slice(0, 3).map((rate) => <li key={rate.id} className="flex justify-between gap-3"><span className="text-soft">{rateName(rate)}</span><span className="shrink-0 font-medium text-ink">{formatRate(rate)}</span></li>)}
                </ul>
              ) : <p className="text-sm text-quiet">Rates on request</p>}
              {canRequest && <Link href={`/trips?guide=${guide.id}&date=${guide.dates[0]}#request`} className="press mt-auto inline-flex h-10 items-center justify-center rounded-full bg-brand px-5 text-sm font-medium text-white hover:bg-brand-hover">Request this guide</Link>}
            </li>
          ))}
        </ul>
      ) : (
        <div className="glass-card mt-6 px-5 py-12 text-center">
          <p className="font-medium text-ink">No guides are marked free {period === 'weekend' ? 'this weekend' : period}.</p>
          <p className="mt-1 text-sm text-quiet">Tell them what you need and they can still offer.</p>
          {canRequest && <Link href="/trips#request" className="press mt-5 inline-flex h-10 items-center rounded-full bg-brand px-5 text-sm font-medium text-white hover:bg-brand-hover">Ask the guides</Link>}
        </div>
      )}
    </>
  )
}

function GuidePicture({ name, src }: { name: string; src: string | null }) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" loading="lazy" decoding="async" className="h-14 w-14 shrink-0 rounded-full bg-inset object-cover" />
  }
  return <span aria-hidden="true" className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-leaf-fill font-semibold text-white">{name.split(/\s+/).slice(0, 2).map((word) => word[0]).join('').toUpperCase()}</span>
}
