import { AppHeader } from '@/components/app-header'
import { connection } from 'next/server'
import { redirect } from 'next/navigation'
import { Ban, Building2, Check, PauseCircle, ShieldCheck, TrendingUp, UserCheck, X } from 'lucide-react'
import { getSupabase, getViewer, getViewerProfile } from '@/lib/supabase/session'
import { ProfilePhotoManager } from '@/components/profile-photo-manager'
import { setAgencyApplicationStatus, setGuideVerificationStatus, setUserAccountStatus } from './actions'

export default async function AdminDashboardPage() {
  await connection()
  const [supabase, user] = await Promise.all([getSupabase(), getViewer()])

  if (!user) redirect('/auth/login')

  // Checked before querying: these lists cover every account on the platform.
  const profile = await getViewerProfile()
  if (profile?.role !== 'admin') redirect('/onboarding')

  const now = new Date()
  const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1)
  const [guidesResult, agenciesResult, explorerResult, bookingsCountResult, packagesResult, bookingsTrendResult] = await Promise.all([
    supabase.from('tour_guides').select('id, tg_license_number, age, badge_languages, employment_type, verification_status, created_at').order('created_at', { ascending: false }),
    supabase.from('agencies').select('id, agency_name, registration_number, application_status, created_at').order('created_at', { ascending: false }),
    supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('role', 'explorer'),
    supabase.from('bookings').select('*', { count: 'exact', head: true }),
    supabase.from('tour_packages').select('*', { count: 'exact', head: true }),
    supabase.from('bookings').select('created_at, total_price_rmy, payment_status').gte('created_at', sixMonthsAgo.toISOString()).order('created_at', { ascending: true }).limit(2000),
  ])

  const accountIds = [...new Set([
    ...(guidesResult.data ?? []).map((guide) => guide.id),
    ...(agenciesResult.data ?? []).map((agency) => agency.id),
  ])]
  const { data: accountProfiles } = accountIds.length
    ? await supabase.from('profiles').select('id, full_name, phone, account_status, status_reason, created_at').in('id', accountIds)
    : { data: [] as { id: string; full_name: string | null; phone: string | null; account_status: 'active' | 'suspended' | 'banned'; status_reason: string | null; created_at: string }[] }
  const profileById = new Map((accountProfiles ?? []).map((item) => [item.id, item]))
  const guideRows = (guidesResult.data ?? []).map((guide) => ({ ...guide, profile: profileById.get(guide.id) }))
  const agencyRows = (agenciesResult.data ?? []).map((agency) => ({ ...agency, profile: profileById.get(agency.id) }))
  const pendingGuides = guideRows.filter((guide) => guide.verification_status === 'pending')
  const pendingAgencies = agencyRows.filter((agency) => agency.application_status === 'pending')
  const statusCounts = { active: 0, suspended: 0, banned: 0 }
  for (const profile of accountProfiles ?? []) statusCounts[profile.account_status] += 1

  const months = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - 5 + index, 1)
    return { key: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`, label: new Intl.DateTimeFormat('en-MY', { month: 'short' }).format(date), bookings: 0, paidRevenue: 0 }
  })
  const monthByKey = new Map(months.map((month) => [month.key, month]))
  for (const booking of bookingsTrendResult.data ?? []) {
    const key = booking.created_at.slice(0, 7)
    const month = monthByKey.get(key)
    if (!month) continue
    month.bookings += 1
    if (booking.payment_status === 'paid') month.paidRevenue += Number(booking.total_price_rmy)
  }
  const maxMonthlyBookings = Math.max(1, ...months.map((month) => month.bookings))
  const metrics = [
    { label: 'Tour guides', value: guidesResult.data?.length ?? 0 },
    { label: 'Agencies', value: agenciesResult.data?.length ?? 0 },
    { label: 'Guests', value: explorerResult.count ?? 0 },
    { label: 'Packages', value: packagesResult.count ?? 0 },
    { label: 'Bookings', value: bookingsCountResult.count ?? 0 },
    { label: 'Needs review', value: pendingGuides.length + pendingAgencies.length },
    { label: 'Active accounts', value: statusCounts.active, detail: `${statusCounts.suspended} suspended · ${statusCounts.banned} banned` },
  ]

  return (
    <div className="min-h-screen bg-canvas text-body">
      <AppHeader role="admin" label="Administration" links={[{ href: '/', label: 'Marketplace' }]} />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-3xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Administration</h1>
          <ProfilePhotoManager name={profile.full_name ?? user.email} avatarUrl={profile.avatar_url} avatarPath={profile.avatar_path} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {metrics.map((metric) => (
            <section key={metric.label} className="glass-panel px-5 py-4">
              <p className="text-sm text-body/60">{metric.label}</p>
              <p className="mt-2 text-3xl font-semibold text-ink">{metric.value}</p>
              {'detail' in metric && <p className="mt-1 text-xs text-quiet">{metric.detail}</p>}
            </section>
          ))}
        </div>

        <section className="mt-8 glass-panel px-5 py-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div><p className="text-xs font-semibold uppercase text-clay">Platform activity</p><h2 className="mt-1 text-xl font-semibold text-ink">Bookings and paid volume</h2></div>
            <p className="flex items-center gap-1.5 text-sm text-quiet"><TrendingUp className="h-4 w-4" /> Last six months</p>
          </div>
          <div className="mt-6 grid h-44 grid-cols-6 items-end gap-3 border-b border-line">
            {months.map((month) => (
              <div key={month.key} className="flex h-full flex-col items-center justify-end gap-2">
                <span className="text-xs text-quiet">{month.bookings}</span>
                <div className="w-full max-w-12 bg-leaf-fill" style={{ height: `${Math.max(4, month.bookings / maxMonthlyBookings * 72)}%` }} title={`${month.label}: ${month.bookings} bookings, RM ${Math.round(month.paidRevenue).toLocaleString('en-MY')} paid`} />
                <span className="pb-2 text-xs text-quiet">{month.label}</span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-faint">Paid volume: RM {Math.round(months.reduce((sum, month) => sum + month.paidRevenue, 0)).toLocaleString('en-MY')}</p>
        </section>

        <section className="mt-8 glass-panel">
          <div className="flex items-center justify-between border-b border-sand-line/60 px-5 py-4">
            <div>
              <h2 className="font-semibold text-ink">Guide verification queue</h2>
              <p className="mt-1 text-sm text-body/60">Review licenses before guides can publish tours.</p>
            </div>
          </div>

          {pendingGuides.length ? (
            <div className="divide-y divide-sand-line/50">
              {pendingGuides.map((guide) => {
                const guideProfile = guide.profile
                return (
                  <article key={guide.id} className="grid gap-4 px-5 py-5 lg:grid-cols-[1fr_180px]">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium text-ink">{guideProfile?.full_name ?? 'Unnamed guide'}</p>
                        <span className="rounded-full bg-warn px-2 py-1 text-xs font-medium text-amber">Pending</span>
                      </div>
                      <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                        <div><dt className="text-body/50">License</dt><dd>{guide.tg_license_number}</dd></div>
                        <div><dt className="text-body/50">Phone</dt><dd>{guideProfile?.phone ?? 'Not provided'}</dd></div>
                        <div><dt className="text-body/50">Languages</dt><dd>{guide.badge_languages.join(', ')}</dd></div>
                        <div><dt className="text-body/50">Employment</dt><dd>{guide.employment_type.replace('_', ' ')}</dd></div>
                      </dl>
                    </div>

                    <div className="flex items-start gap-2 lg:justify-end">
                      <form action={setGuideVerificationStatus.bind(null, guide.id, 'verified')}>
                        <button type="submit" className="inline-flex h-9 items-center gap-1.5 border border-leaf bg-leaf-fill px-3 text-sm font-medium text-white hover:bg-leaf-hover rounded-full press">
                          <Check className="h-4 w-4" /> Verify
                        </button>
                      </form>
                      <form action={setGuideVerificationStatus.bind(null, guide.id, 'rejected')}>
                        <button type="submit" className="inline-flex h-9 items-center gap-1.5 border border-danger/40 px-3 text-sm font-medium text-danger hover:bg-danger/10 rounded-full press">
                          <X className="h-4 w-4" /> Reject
                        </button>
                      </form>
                    </div>
                  </article>
                )
              })}
            </div>
          ) : (
            <div className="px-5 py-12 text-center text-sm text-body/60">
              No guides are waiting for verification.
            </div>
          )}
        </section>

        <section className="mt-8 glass-panel">
          <div className="border-b border-sand-line/60 px-5 py-4">
            <div className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-leaf" /><h2 className="font-semibold text-ink">Tour guide accounts</h2></div>
            <p className="mt-1 text-sm text-body/60">Review account health and suspend or ban guides.</p>
          </div>
          {guideRows.length ? <div className="divide-y divide-sand-line/50">{guideRows.map((guide) => <article key={guide.id} className="flex flex-col justify-between gap-4 px-5 py-4 lg:flex-row lg:items-center"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><p className="font-medium text-ink">{guide.profile?.full_name ?? 'Unnamed guide'}</p><StatusBadge status={guide.profile?.account_status ?? 'active'} /><span className="text-xs text-quiet">License {guide.tg_license_number}</span></div><p className="mt-1 text-sm text-quiet">{guide.badge_languages.join(', ')} · {guide.employment_type.replace('_', ' ')} · {guide.verification_status}</p></div><AccountControls userId={guide.id} status={guide.profile?.account_status ?? 'active'} /></article>)}</div> : <p className="px-5 py-10 text-center text-sm text-quiet">No guide accounts yet.</p>}
        </section>

        <section className="mt-8 glass-panel">
          <div className="border-b border-sand-line/60 px-5 py-4">
            <div className="flex items-center gap-2"><Building2 className="h-4 w-4 text-clay" /><h2 className="font-semibold text-ink">Agency applications and accounts</h2></div>
            <p className="mt-1 text-sm text-body/60">Approve or reject new agencies, and manage account access.</p>
          </div>
          {agencyRows.length ? <div className="divide-y divide-sand-line/50">{agencyRows.map((agency) => <article key={agency.id} className="flex flex-col justify-between gap-4 px-5 py-4 lg:flex-row lg:items-center"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><p className="font-medium text-ink">{agency.agency_name}</p><StatusBadge status={agency.profile?.account_status ?? 'active'} /><span className={`text-xs font-medium ${agency.application_status === 'approved' ? 'text-leaf' : agency.application_status === 'rejected' ? 'text-danger' : 'text-amber'}`}>Application {agency.application_status}</span></div><p className="mt-1 text-sm text-quiet">{agency.registration_number || 'No registration number'} · Contact {agency.profile?.full_name ?? 'Not provided'}</p></div><div className="flex flex-wrap gap-2">{agency.application_status !== 'approved' && <form action={setAgencyApplicationStatus.bind(null, agency.id, 'approved')}><button type="submit" className="inline-flex h-9 items-center gap-1.5 bg-leaf-fill px-3 text-sm font-medium text-white hover:bg-leaf-hover rounded-full press"><UserCheck className="h-4 w-4" />Approve</button></form>}{agency.application_status !== 'rejected' && <form action={setAgencyApplicationStatus.bind(null, agency.id, 'rejected')}><button type="submit" className="inline-flex h-9 items-center gap-1.5 border border-danger px-3 text-sm font-medium text-danger hover:bg-bad rounded-full press"><X className="h-4 w-4" />Reject</button></form>}<AccountControls userId={agency.id} status={agency.profile?.account_status ?? 'active'} /></div></article>)}</div> : <p className="px-5 py-10 text-center text-sm text-quiet">No agency applications yet.</p>}
        </section>
      </main>
    </div>
  )
}

function StatusBadge({ status }: { status: 'active' | 'suspended' | 'banned' }) {
  const styles = status === 'active' ? 'bg-good text-leaf' : status === 'suspended' ? 'bg-warn text-amber' : 'bg-bad text-danger'
  return <span className={`rounded-full px-2 py-1 text-xs font-medium capitalize ${styles}`}>{status}</span>
}

function AccountControls({ userId, status }: { userId: string; status: 'active' | 'suspended' | 'banned' }) {
  return <div className="flex flex-wrap gap-2">
    {status !== 'active' && <form action={setUserAccountStatus.bind(null, userId, 'active', '')}><button type="submit" className="h-9 border border-leaf/40 px-3 text-sm font-medium text-leaf hover:bg-good rounded-full press">Restore</button></form>}
    {status === 'active' && <form action={setUserAccountStatus.bind(null, userId, 'suspended', 'Suspended by an administrator')}><button type="submit" className="inline-flex h-9 items-center gap-1.5 border border-amber px-3 text-sm font-medium text-amber hover:bg-warn rounded-full press"><PauseCircle className="h-4 w-4" />Suspend</button></form>}
    {status !== 'banned' && <form action={setUserAccountStatus.bind(null, userId, 'banned', 'Banned by an administrator')}><button type="submit" className="inline-flex h-9 items-center gap-1.5 border border-danger px-3 text-sm font-medium text-danger hover:bg-bad rounded-full press"><Ban className="h-4 w-4" />Ban</button></form>}
  </div>
}
