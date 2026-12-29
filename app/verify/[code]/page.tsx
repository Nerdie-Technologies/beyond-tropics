import Link from 'next/link'
import { redirect } from 'next/navigation'
import { BadgeCheck, CircleAlert, ShieldX, Star } from 'lucide-react'
import { AppHeader } from '@/components/app-header'
import { outlineClass, primaryClass } from '@/components/form-classes'
import { malaysiaToday } from '@/lib/guide-analytics'
import { getSupabase, getViewer } from '@/lib/supabase/session'
import { formatDate, type BadgeCheck as Check } from '@/lib/trip-types'

export const metadata = { title: 'Guide badge · Beyond Tropics', robots: { index: false } }

export default async function VerifyBadgePage({ params }: { params: Promise<{ code: string }> }) {
  const [{ code }, supabase, user] = await Promise.all([params, getSupabase(), getViewer()])
  if (!user) redirect('/auth/login')
  const { data: badge, error } = /^[0-9a-f]{32}$/i.test(code) ? await supabase.rpc('verify_guide_badge', { p_code: code }) : { data: null, error: null }

  return (
    <div className="min-h-screen bg-canvas text-body">
      <AppHeader />
      <main className="mx-auto max-w-lg px-4 py-8 sm:px-6 lg:py-10">
        {error ? <Problem title="We could not check this badge" detail="Check your connection and scan it again." />
          : !badge ? <Problem title="This badge is not valid" detail="It may be an old one. Ask your guide to open the badge in their own Beyond Tropics account and scan that." />
            : <Result badge={badge} isOwn={badge.guideId === user.id} />}
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/verify" className={outlineClass}>Scan another badge</Link>
          <Link href="/messages" className={outlineClass}>Messages</Link>
        </div>
      </main>
    </div>
  )
}

function Problem({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="glass-panel p-6 text-center">
      <ShieldX className="mx-auto h-12 w-12 text-danger" />
      <h1 className="mt-3 text-2xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>{title}</h1>
      <p className="mt-2 text-sm text-soft">{detail}</p>
    </div>
  )
}

function Result({ badge, isOwn }: { badge: Check; isOwn: boolean }) {
  const today = malaysiaToday()
  const name = badge.name ?? 'This guide'
  const match = badge.trips.find((trip) => trip.isThisGuide)
  // A trip today with someone else matters more than any later match.
  const mismatch = badge.trips.find((trip) => trip.date === today && !trip.isThisGuide && !badge.trips.some((other) => other.date === today && other.isThisGuide))

  return (
    <section aria-label="Badge result" className="glass-panel overflow-hidden">
      <div className={`flex items-center justify-center gap-2 px-5 py-4 font-semibold ${badge.valid ? 'bg-leaf-fill text-white' : 'bg-bad text-danger'}`}>
        {badge.valid ? <><BadgeCheck className="h-6 w-6" /> Verified tour guide</> : <><ShieldX className="h-6 w-6" /> Not an active verified guide</>}
      </div>
      <div className="p-6 text-center">
        {badge.avatarUrl
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={badge.avatarUrl} alt={name} className="mx-auto h-40 w-40 rounded-full object-cover" />
          : <span aria-hidden="true" className="mx-auto grid h-40 w-40 place-items-center rounded-full bg-good text-5xl font-semibold text-leaf">{name.slice(0, 1)}</span>}
        <h1 className="mt-4 text-3xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>{name}</h1>
        <p className="mt-2 flex flex-wrap items-center justify-center gap-x-3 text-sm text-soft">
          <span>Licence ending {badge.licenseEnd}</span>
          {badge.reviews > 0 && <span className="inline-flex items-center gap-1"><Star className="h-4 w-4 fill-coral text-coral" /> {Number(badge.rating).toFixed(1)} ({badge.reviews})</span>}
        </p>
        <p className="mt-1 text-sm text-soft">{badge.languages.join(' · ')}</p>
        <p className="mt-4 text-sm font-medium text-ink">{badge.avatarUrl ? 'Is this the person in front of you? If not, do not go with them.' : 'This guide has no photo yet. Ask to see their licence and check the last 4 characters.'}</p>
      </div>
      {!isOwn && (
        <div className="border-t border-line-soft px-6 py-4 text-sm">
          {mismatch ? (
            <p className="flex items-start gap-2 text-danger"><CircleAlert className="mt-0.5 h-5 w-5 shrink-0" /><span><strong className="font-semibold">Not the guide on your trip today.</strong> {mismatch.guideName ? `${mismatch.title} is with ${mismatch.guideName}.` : `No guide has been named for ${mismatch.title} yet.`} Ask your host in the group chat before you go.</span></p>
          ) : match ? (
            <p className="flex items-start gap-2 text-leaf"><BadgeCheck className="mt-0.5 h-5 w-5 shrink-0" /><span><strong className="font-semibold">This is your guide</strong> for {match.title} {match.date === today ? 'today' : `on ${formatDate(match.date)}`}.</span></p>
          ) : <p className="flex items-start gap-2 text-soft"><CircleAlert className="mt-0.5 h-5 w-5 shrink-0" />{name} is not the guide on any of your current trips.</p>}
        </div>
      )}
      {badge.valid && <div className="border-t border-line-soft px-6 py-4 text-center"><Link href={`/guides/${badge.guideId}`} className={primaryClass}>See their profile</Link></div>}
    </section>
  )
}
