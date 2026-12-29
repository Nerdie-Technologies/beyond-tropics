import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { ArrowLeft, BedDouble, CalendarDays, MapPin, UserRound, Users } from 'lucide-react'
import { primaryClass } from '@/components/form-classes'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'
import { getGuideNames, getTrails } from '@/lib/supabase/queries'

type Props = { params: Promise<{ id: string }> }
const findTrail = async (params: Props['params']) => {
  const { id } = await params
  return (await getTrails()).find((trail) => trail.id === id)
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const trail = await findTrail(params)
  return trail ? { title: `${trail.title} · Beyond Tropics`, description: trail.description?.slice(0, 160) } : { title: 'Kampung trails · Beyond Tropics' }
}

export default function TrailPage({ params }: Props) {
  return (
    <div className="min-h-screen bg-canvas text-body">
      <SiteHeader />
      <main className="mx-auto min-h-[60vh] max-w-4xl px-4 py-8 sm:px-6">
        <Link href="/trails" className="inline-flex items-center gap-2 text-sm text-quiet hover:text-ink"><ArrowLeft className="h-4 w-4" /> Kampung trails</Link>
        <Suspense fallback={<div className="skeleton mt-6 h-[32rem]" />}><Trail params={params} /></Suspense>
      </main>
      <SiteFooter />
    </div>
  )
}

async function Trail({ params }: Props) {
  const trail = await findTrail(params)
  if (!trail) notFound()
  const guideNames = await getGuideNames([...new Set(trail.trail_days.flatMap((day) => day.guideId ?? []))].sort())
  const villages = [...new Set(trail.trail_days.map((day) => day.village).filter(Boolean))]

  return (
    <article className="mt-5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {trail.cover_image_url && <img src={trail.cover_image_url} alt="" className="mb-6 aspect-[2/1] w-full rounded-3xl bg-inset object-cover" />}
      <h1 className="text-3xl font-semibold text-ink sm:text-4xl" style={{ fontFamily: 'var(--font-fraunces)' }}>{trail.title}</h1>
      <p className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-soft">
        <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-4 w-4 text-clay" />{trail.trail_days.length} days</span>
        <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4 text-clay" />{trail.location}</span>
        <span className="inline-flex items-center gap-1.5"><Users className="h-4 w-4 text-clay" />Up to {trail.max_group_size}</span>
        {trail.muslim_friendly && <span className="rounded-full bg-good px-2.5 py-0.5 text-xs font-medium text-leaf">Muslim-friendly</span>}
      </p>
      {trail.description && <p className="mt-5 max-w-2xl whitespace-pre-wrap text-base leading-7 text-body">{trail.description}</p>}
      {villages.length > 1 && <p className="mt-4 text-sm font-medium text-ink">{villages.join(' → ')}</p>}

      <h2 className="mt-9 text-2xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Day by day</h2>
      <ol className="mt-4 space-y-4">
        {trail.trail_days.map((day, index) => {
          const guideName = day.guideId ? guideNames[day.guideId] : undefined
          return (
            <li key={index} className="glass-panel p-5">
              <p className="text-sm text-quiet">Day {index + 1}{day.village && ` · ${day.village}`}</p>
              <h3 className="mt-1 text-lg font-semibold text-ink">{day.title}</h3>
              {day.activities && <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-soft">{day.activities}</p>}
              {(day.homestay || guideName) && (
                <p className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-body">
                  {day.homestay && <span className="inline-flex items-center gap-1.5"><BedDouble className="h-4 w-4 text-clay" />Night at {day.homestay}</span>}
                  {guideName && <span className="inline-flex items-center gap-1.5"><UserRound className="h-4 w-4 text-clay" />With <Link href={`/guides/${day.guideId}`} className="font-medium text-leaf hover:underline">{guideName}</Link></span>}
                </p>
              )}
            </li>
          )
        })}
      </ol>
      <div className="glass-panel mt-8 flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <p className="text-xl font-semibold text-ink">RM {trail.base_price_rmy.toFixed(0)} <span className="text-sm font-normal text-quiet">per guest, all {trail.trail_days.length} days</span></p>
          {trail.guideName && <p className="mt-1 text-sm text-soft">Run by <Link href={`/agencies/${trail.agency_id}`} className="font-medium text-leaf hover:underline">{trail.guideName}</Link></p>}
        </div>
        <Link href={`/bookings/new?packageId=${trail.id}`} className={primaryClass}>Request this trail</Link>
      </div>
    </article>
  )
}
