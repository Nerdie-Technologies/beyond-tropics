import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { AppHeader } from '@/components/app-header'
import { malaysiaToday } from '@/lib/guide-analytics'
import { getSavedTrip } from '@/lib/supabase/saved-trips'
import { getViewer, getViewerProfile } from '@/lib/supabase/session'
import type { TripDetails } from '@/lib/saved-trips'
import { addDays } from '@/lib/trip-dates'
import { TripEditor } from './trip-editor'

export const metadata = { title: 'Edit trip · Beyond Tropics' }

/** Edits a saved trip. /trips/new starts an empty one. */
export default async function EditTripPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, user] = await Promise.all([params, getViewer()])
  if (!user) redirect(`/auth/login?next=${encodeURIComponent(`/trips/${id}`)}`)
  if (!(await getViewerProfile())?.role) redirect('/onboarding')

  const isNew = id === 'new'
  const saved = isNew ? null : await getSavedTrip(id)
  if (!isNew && !saved) notFound()
  const startDate = addDays(malaysiaToday(), 7)
  const trip: TripDetails = saved ?? {
    title: '', destination: '', summary: '', startDate, endDate: addDays(startDate, 1), guests: 2, budget: null,
    days: [{ heading: '', activities: [] }, { heading: '', activities: [] }],
  }

  return (
    <div className="min-h-screen bg-canvas text-body">
      <AppHeader />
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:py-10">
        <Link href="/trips#my-trips" className="inline-flex items-center gap-2 text-sm text-quiet hover:text-ink"><ArrowLeft className="h-4 w-4" /> My trips</Link>
        <h1 className="mb-6 mt-4 text-3xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>{isNew ? 'Write your own trip' : 'Edit trip'}</h1>
        <TripEditor key={saved?.updatedAt ?? 'new'} trip={trip} id={saved?.id ?? null} />
      </main>
    </div>
  )
}
