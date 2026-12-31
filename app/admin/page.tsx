import { AppHeader } from '@/components/app-header'
import { connection } from 'next/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { ArrowRight, Building2, Check, ShieldCheck, TrendingUp, UserCheck, X } from 'lucide-react'
import { getSupabase, getViewer, getViewerProfile } from '@/lib/supabase/session'
import { malaysiaToday } from '@/lib/guide-analytics'
import { ProfilePhotoManager } from '@/components/profile-photo-manager'
import { AccountControls, StatusBadge } from './account-controls'
import { setAgencyApplicationStatus, setGuideVerificationStatus } from './actions'

export default async function AdminDashboardPage() {
  await connection()
  const [supabase, user] = await Promise.all([getSupabase(), getViewer()])

  if (!user) redirect('/auth/login')

  // Checked before querying: these lists cover every account on the platform.
  const profile = await getViewerProfile()
  if (profile?.role !== 'admin') redirect('/onboarding')

  const now = new Date()
  const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1)
  const [guidesResult, agenciesResult, explorerResult, bookingsCountResult, packagesResult, bookingsTrendResult, storiesResult, featuredResult, businessesResult, postsResult, messagesResult, correctionsResult, flaggedCorrectionsResult, overduePaymentsResult, activeResult, suspendedResult, bannedResult] = await Promise.all([
    supabase.from('tour_guides').select('id, tg_license_number, age, badge_languages, employment_type, verification_status, created_at').order('created_at', { ascending: false }),
    supabase.from('agencies').select('id, agency_name, registration_number, application_status, created_at').order('created_at', { ascending: false }),
    supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('role', 'explorer'),
    supabase.from('bookings').select('*', { count: 'exact', head: true }),
    supabase.from('tour_packages').select('*', { count: 'exact', head: true }),
    supabase.from('bookings').select('created_at, total_price_rmy, payment_status').gte('created_at', sixMonthsAgo.toISOString()).order('created_at', { ascending: true }).limit(2000),
    supabase.from('trip_stories').select('*', { count: 'exact', head: true }).in('visibility', ['link', 'public']),
    supabase.from('featured_packages').select('package_id', { count: 'exact', head: true }),
    supabase.from('businesses').select('id', { count: 'exact', head: true }),
    supabase.from('content_posts').select('id', { count: 'exact', head: true }).eq('status', 'published'),
    supabase.from('contact_messages').select('id', { count: 'exact', head: true }).eq('status', 'new'),
    supabase.from('job_corrections').select('id', { count: 'exact', head: true }),
    supabase.from('job_corrections').select('id', { count: 'exact', head: true }).not('flagged_at', 'is', null).is('undone_at', null),
    supabase.from('guide_job_payments').select('id', { count: 'exact', head: true }).eq('status', 'unpaid').lt('due_on', malaysiaToday()),
    ...(['active', 'suspended', 'banned'] as const).map((status) => supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('account_status', status)),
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
    { href: '/admin/guides', label: 'Tour guides', value: guidesResult.data?.length ?? 0 },
    { href: '/admin/agencies', label: 'Agencies', value: agenciesResult.data?.length ?? 0 },
    { href: '/admin/guests', label: 'Guests', value: explorerResult.count ?? 0 },
    { href: '/admin/packages', label: 'Packages', value: packagesResult.count ?? 0 },
    { href: '/admin/packages?featured=1', label: 'Featured tours', value: featuredResult.count ?? 0 },
    { href: '/admin/directory', label: 'Local businesses', value: businessesResult.count ?? 0 },
    { href: '/admin/bookings', label: 'Bookings', value: bookingsCountResult.count ?? 0 },
    { href: '/admin/stories', label: 'Trip stories', value: storiesResult.count ?? 0 },
    { href: '/content', label: 'Articles', value: postsResult.count ?? 0, detail: 'Published · write and review' },
    { href: '/admin/messages', label: 'Contact messages', value: messagesResult.count ?? 0, detail: 'New · from the Contact page' },
    { href: '/admin/corrections', label: 'Job corrections', value: correctionsResult.count ?? 0, detail: `${flaggedCorrectionsResult.count ?? 0} waiting for review · jobs guides marked cancelled` },
    { href: '/admin/payments', label: 'Overdue guide payments', value: overduePaymentsResult.count ?? 0, detail: 'Jobs guides marked unpaid, past the due date' },
    { href: '/admin/review', label: 'Needs review', value: pendingGuides.length + pendingAgencies.length },
    { href: '/admin/accounts?status=active', label: 'Active accounts', value: activeResult.count ?? 0, detail: `${suspendedResult.count ?? 0} suspended · ${bannedResult.count ?? 0} banned` },
  ]

  return (
    <div className="min-h-screen text-body">
      <AppHeader />

      <main className="page-shell py-8">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <h1 className="type-h1 text-ink">Administration</h1>
          <ProfilePhotoManager name={profile.full_name ?? user.email} avatarUrl={profile.avatar_url} avatarPath={profile.avatar_path} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {metrics.map((metric) => (
            <Link key={metric.label} href={metric.href} className="glass-panel lift group px-4 sm:px-6 py-4 outline-none hover:border-leaf focus-visible:ring-2 focus-visible:ring-leaf">
              <p className="flex items-center justify-between text-sm text-body/70">{metric.label}<ArrowRight className="h-4 w-4 text-faint group-hover:text-leaf" /></p>
              <p className="mt-2 text-3xl font-semibold text-ink">{metric.value}</p>
              {'detail' in metric && <p className="mt-1 text-xs text-quiet">{metric.detail}</p>}
            </Link>
          ))}
        </div>

        <section className="mt-8 glass-panel px-4 sm:px-6 py-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div><p className="type-eyebrow text-clay">Platform activity</p><h2 className="type-h3 mt-1 text-ink">Bookings and paid volume</h2></div>
            <p className="flex items-center gap-2 text-sm text-quiet"><TrendingUp className="h-4 w-4" /> Last six months</p>
          </div>
          <div className="mt-6 grid h-44 grid-cols-6 items-end gap-4 border-b border-line">
            {months.map((month) => (
              <div key={month.key} className="flex h-full flex-col items-center justify-end gap-2">
                <span className="text-xs text-quiet">{month.bookings}</span>
                <div className="w-full max-w-12 bg-leaf-fill" style={{ height: `${Math.max(4, month.bookings / maxMonthlyBookings * 72)}%` }} title={`${month.label}: ${month.bookings} bookings, RM ${Math.round(month.paidRevenue).toLocaleString('en-MY')} paid`} />
                <span className="pb-2 text-xs text-quiet">{month.label}</span>
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs text-faint">Paid volume: RM {Math.round(months.reduce((sum, month) => sum + month.paidRevenue, 0)).toLocaleString('en-MY')}</p>
        </section>

        <section className="mt-8 glass-panel">
          <div className="flex items-center justify-between border-b border-sand-line/60 px-4 sm:px-6 py-4">
            <div>
              <h2 className="type-h3 text-ink">Guide verification queue</h2>
              <p className="mt-1 text-sm text-body/60">Review licenses before guides can publish tours.</p>
            </div>
          </div>

          {pendingGuides.length ? (
            <div className="divide-y divide-sand-line/50">
              {pendingGuides.map((guide) => {
                const guideProfile = guide.profile
                return (
                  <article key={guide.id} className="grid gap-4 px-4 sm:px-6 py-6 lg:grid-cols-[1fr_180px]">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium text-ink">{guideProfile?.full_name ?? 'Unnamed guide'}</p>
                        <span className="rounded-full bg-warn px-2 py-1 text-xs font-medium text-amber">Pending</span>
                      </div>
                      <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
                        <div><dt className="text-body/50">License</dt><dd>{guide.tg_license_number}</dd></div>
                        <div><dt className="text-body/50">Phone</dt><dd>{guideProfile?.phone ?? 'Not provided'}</dd></div>
                        <div><dt className="text-body/50">Languages</dt><dd>{guide.badge_languages.join(', ')}</dd></div>
                        <div><dt className="text-body/50">Employment</dt><dd>{guide.employment_type.replace('_', ' ')}</dd></div>
                      </dl>
                    </div>

                    <div className="flex items-start gap-2 lg:justify-end">
                      <form action={setGuideVerificationStatus.bind(null, guide.id, 'verified')}>
                        <button type="submit" className="inline-flex h-10 items-center gap-2 border border-leaf bg-leaf-fill px-4 text-sm font-medium text-white hover:bg-leaf-hover rounded-full press">
                          <Check className="h-4 w-4" /> Verify
                        </button>
                      </form>
                      <form action={setGuideVerificationStatus.bind(null, guide.id, 'rejected')}>
                        <button type="submit" className="inline-flex h-10 items-center gap-2 border border-danger/40 px-4 text-sm font-medium text-danger hover:bg-danger/10 rounded-full press">
                          <X className="h-4 w-4" /> Reject
                        </button>
                      </form>
                    </div>
                  </article>
                )
              })}
            </div>
          ) : (
            <div className="px-4 sm:px-6 py-12 text-center text-sm text-body/60">
              No guides are waiting for verification.
            </div>
          )}
        </section>

        <div className="mt-8 grid items-start gap-6 2xl:grid-cols-2">
        <section className="glass-panel min-w-0">
          <div className="border-b border-sand-line/60 px-4 sm:px-6 py-4">
            <div className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-leaf" /><h2 className="type-h3 text-ink">Tour guide accounts</h2></div>
            <p className="mt-1 text-sm text-body/60">Review account health and suspend or ban guides.</p>
          </div>
          {guideRows.length ? <div className="divide-y divide-sand-line/50">{guideRows.map((guide) => <article key={guide.id} className="flex flex-col justify-between gap-4 px-4 sm:px-6 py-4 lg:flex-row lg:items-center"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><p className="font-medium text-ink">{guide.profile?.full_name ?? 'Unnamed guide'}</p><StatusBadge status={guide.profile?.account_status ?? 'active'} /><span className="text-xs text-quiet">License {guide.tg_license_number}</span></div><p className="mt-1 text-sm text-quiet">{guide.badge_languages.join(', ')} · {guide.employment_type.replace('_', ' ')} · {guide.verification_status}</p></div><AccountControls userId={guide.id} status={guide.profile?.account_status ?? 'active'} /></article>)}</div> : <p className="px-4 sm:px-6 py-10 text-center text-sm text-quiet">No guide accounts yet.</p>}
        </section>

        <section className="glass-panel min-w-0">
          <div className="border-b border-sand-line/60 px-4 sm:px-6 py-4">
            <div className="flex items-center gap-2"><Building2 className="h-4 w-4 text-clay" /><h2 className="type-h3 text-ink">Agency applications and accounts</h2></div>
            <p className="mt-1 text-sm text-body/60">Approve or reject new agencies, and manage account access.</p>
          </div>
          {agencyRows.length ? <div className="divide-y divide-sand-line/50">{agencyRows.map((agency) => <article key={agency.id} className="flex flex-col justify-between gap-4 px-4 sm:px-6 py-4 lg:flex-row lg:items-center"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><p className="font-medium text-ink">{agency.agency_name}</p><StatusBadge status={agency.profile?.account_status ?? 'active'} /><span className={`text-xs font-medium ${agency.application_status === 'approved' ? 'text-leaf' : agency.application_status === 'rejected' ? 'text-danger' : 'text-amber'}`}>Application {agency.application_status}</span></div><p className="mt-1 text-sm text-quiet">{agency.registration_number || 'No registration number'} · Contact {agency.profile?.full_name ?? 'Not provided'}</p></div><div className="flex flex-wrap gap-2">{agency.application_status !== 'approved' && <form action={setAgencyApplicationStatus.bind(null, agency.id, 'approved')}><button type="submit" className="inline-flex h-10 items-center gap-2 bg-leaf-fill px-4 text-sm font-medium text-white hover:bg-leaf-hover rounded-full press"><UserCheck className="h-4 w-4" />Approve</button></form>}{agency.application_status !== 'rejected' && <form action={setAgencyApplicationStatus.bind(null, agency.id, 'rejected')}><button type="submit" className="inline-flex h-10 items-center gap-2 border border-danger px-4 text-sm font-medium text-danger hover:bg-bad rounded-full press"><X className="h-4 w-4" />Reject</button></form>}<AccountControls userId={agency.id} status={agency.profile?.account_status ?? 'active'} /></div></article>)}</div> : <p className="px-4 sm:px-6 py-10 text-center text-sm text-quiet">No agency applications yet.</p>}
        </section>
        </div>
      </main>
    </div>
  )
}
