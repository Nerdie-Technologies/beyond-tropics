import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { AppHeader } from '@/components/app-header'
import { getSiteOrigin } from '@/lib/site-origin'
import { getSupabase, getViewer, getViewerProfile } from '@/lib/supabase/session'
import { StoryEditor } from './story-editor'

export const metadata = { title: 'Trip story · Beyond Tropics' }

export default async function StoryEditorPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, supabase, user] = await Promise.all([params, getSupabase(), getViewer()])
  if (!user) redirect('/auth/login')
  const [{ data: trip }, { data: story }, profile, origin] = await Promise.all([
    supabase.rpc('booking_trip', { p_booking_id: id }),
    supabase.from('trip_stories').select('id, author_name, title, body, photos, stops, visibility, is_hidden').eq('booking_id', id).eq('author_id', user.id).maybeSingle(),
    getViewerProfile(),
    getSiteOrigin(),
  ])
  if (!trip || (trip.role !== 'guest' && trip.role !== 'member')) notFound()

  return (
    <div className="min-h-screen bg-canvas text-body">
      <AppHeader />
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:py-10">
        <Link href={`/bookings/${id}`} className="inline-flex items-center gap-2 text-sm text-quiet hover:text-ink"><ArrowLeft className="h-4 w-4" /> Back to the trip</Link>
        <h1 className="mt-4 text-3xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Tell the story</h1>
        <p className="mt-2 text-sm text-quiet">A page with your photos and words from {trip.title}. You choose who sees it.</p>
        {trip.status === 'completed' ? (
          <StoryEditor
            bookingId={id}
            origin={origin}
            hidden={story?.is_hidden ?? false}
            initial={story
              ? { id: story.id, authorName: story.author_name === 'A guest' ? firstName(profile?.full_name) : story.author_name, title: story.title, body: story.body, photos: story.photos.map((path) => ({ path, url: supabase.storage.from('trip-stories').getPublicUrl(path).data.publicUrl })), showStops: story.stops.length > 0, visibility: story.visibility }
              : { id: null, authorName: firstName(profile?.full_name), title: trip.title.slice(0, 90), body: '', photos: [], showStops: true, visibility: 'link' }}
          />
        ) : <p className="glass-panel mt-6 px-5 py-8 text-center text-sm text-quiet">You can tell the story once your host marks the trip complete.</p>}
      </main>
    </div>
  )
}

const firstName = (name: string | null | undefined) => {
  const first = name?.trim().split(/\s+/)[0] ?? ''
  return first.length >= 2 ? first.slice(0, 40) : 'A guest'
}
