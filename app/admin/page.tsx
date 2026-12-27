import Link from 'next/link'
import { connection } from 'next/server'
import { redirect } from 'next/navigation'
import { Check, X } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { setGuideVerificationStatus } from './actions'

export const instant = false

export default async function AdminDashboardPage() {
  await connection()
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect('/auth/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle()

  if (profile?.role !== 'admin') redirect('/onboarding')

  const [guidesResult, bookingsResult, packagesResult, pendingResult] = await Promise.all([
    supabase.from('tour_guides').select('*', { count: 'exact', head: true }),
    supabase.from('bookings').select('*', { count: 'exact', head: true }),
    supabase.from('tour_packages').select('*', { count: 'exact', head: true }),
    supabase
      .from('tour_guides')
      .select('id, tg_license_number, age, badge_languages, employment_type, target_markets, created_at')
      .eq('verification_status', 'pending')
      .order('created_at', { ascending: false }),
  ])

  const guideIds = (pendingResult.data ?? []).map((guide) => guide.id)
  const { data: guideProfiles } = guideIds.length
    ? await supabase.from('profiles').select('id, full_name, phone').in('id', guideIds)
    : { data: [] }

  const profileById = new Map((guideProfiles ?? []).map((item) => [item.id, item]))

  const metrics = [
    { label: 'Tour guides', value: guidesResult.count ?? 0 },
    { label: 'Packages', value: packagesResult.count ?? 0 },
    { label: 'Bookings', value: bookingsResult.count ?? 0 },
    { label: 'Pending reviews', value: pendingResult.data?.length ?? 0 },
  ]

  return (
    <div className="min-h-screen bg-[#F2F1EC] text-[#1C2420]">
      <header className="border-b border-[#D9C79C]/60 bg-[#163A2E] text-[#F2ECD8]">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6">
          <div>
            <p className="text-xs font-medium uppercase text-[#F2ECD8]/60">Administration</p>
            <h1 className="text-lg font-semibold">Beyond Tropics</h1>
          </div>
          <Link href="/" className="text-sm text-[#F2ECD8]/80 hover:text-white">View marketplace</Link>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {metrics.map((metric) => (
            <section key={metric.label} className="border border-[#D9C79C]/70 bg-white px-5 py-4">
              <p className="text-sm text-[#1C2420]/60">{metric.label}</p>
              <p className="mt-2 text-3xl font-semibold text-[#163A2E]">{metric.value}</p>
            </section>
          ))}
        </div>

        <section className="mt-8 border border-[#D9C79C]/70 bg-white">
          <div className="flex items-center justify-between border-b border-[#D9C79C]/60 px-5 py-4">
            <div>
              <h2 className="font-semibold text-[#163A2E]">Guide verification queue</h2>
              <p className="mt-1 text-sm text-[#1C2420]/60">Review licenses before guides can publish tours.</p>
            </div>
          </div>

          {pendingResult.data?.length ? (
            <div className="divide-y divide-[#D9C79C]/50">
              {pendingResult.data.map((guide) => {
                const guideProfile = profileById.get(guide.id)
                return (
                  <article key={guide.id} className="grid gap-4 px-5 py-5 lg:grid-cols-[1fr_180px]">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium text-[#163A2E]">{guideProfile?.full_name ?? 'Unnamed guide'}</p>
                        <span className="rounded-full bg-[#F4E7BC] px-2 py-1 text-xs font-medium text-[#7A5C12]">Pending</span>
                      </div>
                      <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                        <div><dt className="text-[#1C2420]/50">License</dt><dd>{guide.tg_license_number}</dd></div>
                        <div><dt className="text-[#1C2420]/50">Phone</dt><dd>{guideProfile?.phone ?? 'Not provided'}</dd></div>
                        <div><dt className="text-[#1C2420]/50">Languages</dt><dd>{guide.badge_languages.join(', ')}</dd></div>
                        <div><dt className="text-[#1C2420]/50">Employment</dt><dd>{guide.employment_type.replace('_', ' ')}</dd></div>
                      </dl>
                    </div>

                    <div className="flex items-start gap-2 lg:justify-end">
                      <form action={setGuideVerificationStatus.bind(null, guide.id, 'verified')}>
                        <button type="submit" className="inline-flex h-9 items-center gap-1.5 border border-[#2E7D5B] bg-[#2E7D5B] px-3 text-sm font-medium text-white hover:bg-[#245F47]">
                          <Check className="h-4 w-4" /> Verify
                        </button>
                      </form>
                      <form action={setGuideVerificationStatus.bind(null, guide.id, 'rejected')}>
                        <button type="submit" className="inline-flex h-9 items-center gap-1.5 border border-[#C84D3D]/40 px-3 text-sm font-medium text-[#A43A2E] hover:bg-[#C84D3D]/10">
                          <X className="h-4 w-4" /> Reject
                        </button>
                      </form>
                    </div>
                  </article>
                )
              })}
            </div>
          ) : (
            <div className="px-5 py-12 text-center text-sm text-[#1C2420]/60">
              No guides are waiting for verification.
            </div>
          )}
        </section>
      </main>
    </div>
  )
}
