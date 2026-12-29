import { redirect } from 'next/navigation'
import { AppHeader } from '@/components/app-header'
import { malaysiaToday } from '@/lib/guide-analytics'
import { getSupabase, getViewer, getViewerProfile } from '@/lib/supabase/session'
import { GroupProfileForm } from './group-profile-form'
import { RequestList, TravellerList, TripList } from './group-lists'

export const metadata = { title: 'Join a group · Beyond Tropics' }

export default async function GroupsPage() {
  const [supabase, user] = await Promise.all([getSupabase(), getViewer()])
  if (!user) redirect('/auth/login?next=%2Fgroups')
  const viewerProfile = await getViewerProfile()
  if (viewerProfile?.role !== 'explorer') redirect('/onboarding')

  const [{ data: explorer }, { data: profile }, { data: trips }, { data: travellers }, { data: requests }, { data: openTrips }] = await Promise.all([
    supabase.from('explorers').select('age').eq('id', user.id).maybeSingle(),
    supabase.from('group_profiles').select('is_open, show_photo, display_name, intro, destinations, date_from, date_to').eq('user_id', user.id).maybeSingle(),
    supabase.rpc('list_group_trips'),
    supabase.rpc('list_group_travellers'),
    supabase.rpc('my_group_requests'),
    supabase.from('group_trips').select('booking_id').eq('status', 'open'),
  ])
  if (!explorer) redirect('/onboarding/explorer')
  const isAdult = (explorer.age ?? 0) >= 18

  const { data: bookings } = await supabase.from('bookings').select('id, package_id, title, booking_date').eq('explorer_id', user.id)
    .in('id', (openTrips ?? []).map((trip) => trip.booking_id)).in('status', ['pending', 'confirmed']).gte('booking_date', malaysiaToday())
  const { data: packages } = await supabase.from('tour_packages').select('id, title').in('id', (bookings ?? []).flatMap((booking) => booking.package_id ?? []))
  const titles = new Map((packages ?? []).map((pkg) => [pkg.id, pkg.title]))
  const myTrips = (bookings ?? []).map((booking) => ({ id: booking.id, title: booking.title ?? titles.get(booking.package_id ?? '') ?? 'Tour', date: booking.booking_date }))

  return (
    <div className="min-h-screen bg-canvas text-body">
      <AppHeader />
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:py-10">
        <h1 className="text-3xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Join a group</h1>
        <p className="mt-2 max-w-2xl text-sm text-quiet">Travel with other guests and share a guide. You stay private until you open yourself to requests below.</p>
        {isAdult ? (
          <>
            <RequestList requests={requests ?? []} />
            <GroupProfileForm
              key={JSON.stringify(profile)}
              firstName={viewerProfile.full_name?.trim().split(/\s+/)[0] ?? ''}
              hasPhoto={Boolean(viewerProfile.avatar_url)}
              profile={profile ? { isOpen: profile.is_open, showPhoto: profile.show_photo, displayName: profile.display_name, intro: profile.intro, destinations: profile.destinations, dateFrom: profile.date_from ?? '', dateTo: profile.date_to ?? '' } : null}
            />
            <TripList trips={trips ?? []} canAsk={Boolean(profile)} />
            <TravellerList travellers={travellers ?? []} myTrips={myTrips} />
          </>
        ) : <p className="glass-panel mt-6 px-5 py-8 text-center text-sm text-quiet">Joining other guests is only for people aged 18 or older. Your age is on your guest profile.</p>}
      </main>
    </div>
  )
}
