import Link from 'next/link'
import { redirect } from 'next/navigation'
import { BadgeCheck } from 'lucide-react'
import { renderSVG } from 'uqr'
import { AppHeader } from '@/components/app-header'
import { getSiteOrigin } from '@/lib/site-origin'
import { getSupabase, getViewer, getViewerProfile } from '@/lib/supabase/session'
import { BadgeButtons } from './badge-buttons'

export const metadata = { title: 'My badge · Beyond Tropics' }

export default async function BadgePage() {
  const [supabase, user] = await Promise.all([getSupabase(), getViewer()])
  if (!user) redirect('/auth/login?next=%2Fdashboard%2Ftour-guide%2Fbadge')
  const profile = await getViewerProfile()
  if (profile?.role !== 'tour_guide') redirect('/onboarding')
  const [{ data: code }, { data: guide }, origin] = await Promise.all([
    supabase.rpc('my_badge_code', {}),
    supabase.from('tour_guides').select('tg_license_number, badge_languages').eq('id', user.id).maybeSingle(),
    getSiteOrigin(),
  ])
  const name = profile.full_name ?? 'Tour guide'

  return (
    <div className="min-h-screen bg-canvas text-body print:bg-white">
      <div className="print:hidden"><AppHeader /></div>
      <main className="mx-auto max-w-lg px-4 py-8 sm:px-6 lg:py-10">
        <div className="print:hidden">
          <h1 className="text-3xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>My badge</h1>
          <p className="mt-2 text-sm text-quiet">Show this when you meet your guests. They scan it to see that you are verified and that you are their guide.</p>
        </div>
        {code && guide ? (
          <>
            <article aria-label="Guide badge" className="glass-panel mt-6 overflow-hidden text-center">
              <p className="flex items-center justify-center gap-2 bg-leaf-fill px-5 py-4 font-semibold text-white"><BadgeCheck className="h-6 w-6" /> Verified tour guide</p>
              <div className="p-6">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {profile.avatar_url && <img src={profile.avatar_url} alt={name} className="mx-auto mb-3 h-24 w-24 rounded-full object-cover" />}
                <p className="text-2xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>{name}</p>
                <p className="mt-1 text-sm text-soft">Licence {guide.tg_license_number} · {guide.badge_languages.join(', ')}</p>
                <div role="img" aria-label="Badge QR code" className="mx-auto mt-5 w-64 max-w-full rounded-2xl bg-white p-3" dangerouslySetInnerHTML={{ __html: renderSVG(`${origin}/verify/${code}`, { ecc: 'M', border: 2 }) }} />
                <p className="mt-3 break-all font-mono text-xs text-quiet">{code}</p>
              </div>
            </article>
            {!profile.avatar_url && <p className="mt-4 rounded-2xl bg-warn px-4 py-3 text-sm text-amber print:hidden">Add a clear photo of your face to <Link href="/dashboard/tour-guide/profile" className="font-medium underline">your profile</Link>. Guests compare it with you.</p>}
            <BadgeButtons />
          </>
        ) : <p className="glass-panel mt-6 px-5 py-8 text-center text-sm text-quiet">Your badge appears here once an administrator has verified your licence.</p>}
      </main>
    </div>
  )
}
