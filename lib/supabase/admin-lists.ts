import 'server-only'
import { contactTopicLabel } from '@/lib/contact'
import { malaysiaToday } from '@/lib/guide-analytics'
import type { AccountStatus } from '@/lib/supabase/database.types'
import type { getSupabase } from '@/lib/supabase/session'

type Supabase = Awaited<ReturnType<typeof getSupabase>>

export type AdminRow = {
  id: string
  title: string
  detail: string
  /** The public page for this row, when it has one. */
  href?: string
  badge?: { label: string; tone: 'good' | 'warn' | 'bad' }
  account?: { id: string; status: AccountStatus }
  review?: 'guide' | 'agency'
  story?: { hidden: boolean }
  /** A longer text shown under the details, such as a contact message. */
  body?: string
  contact?: { handled: boolean; email: string }
  feature?: { published: boolean; featured: { until: string | null } | null }
  /** A past job a guide marked cancelled, which an admin can undo. */
  correction?: { undone: boolean }
}
export type AdminListParams = { query: string; status: AccountStatus | null; featured: boolean; from: number; to: number }
type AdminList = { title: string; searchLabel: string; load: (supabase: Supabase, params: AdminListParams) => Promise<{ rows: AdminRow[]; total: number }> }

const dateFormat = new Intl.DateTimeFormat('en-MY', { dateStyle: 'medium' })
const formatDate = (value: string) => dateFormat.format(new Date(value.length === 10 ? `${value}T12:00:00` : value))
const ringgit = new Intl.NumberFormat('en-MY', { maximumFractionDigits: 2 })
const details = (...parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(' · ')
const like = (query: string) => `%${query.replace(/[%_\\]/g, '\\$&')}%`

const ROLE_LABELS = { explorer: 'Guest', tour_guide: 'Tour guide', agency: 'Agency', admin: 'Administrator' }
const REVIEW_TONES = { pending: 'warn', verified: 'good', approved: 'good', rejected: 'bad' } as const
const BOOKING_TONES = { pending: 'warn', confirmed: 'good', completed: 'good', cancelled: 'bad' } as const

async function profilesById(supabase: Supabase, ids: (string | null)[]) {
  const { data } = await supabase.from('profiles').select('id, full_name, phone, account_status').in('id', [...new Set(ids.filter((id) => id !== null))])
  return new Map((data ?? []).map((profile) => [profile.id, profile]))
}

async function agencyNames(supabase: Supabase, ids: (string | null)[]) {
  const { data } = await supabase.from('agencies').select('id, agency_name').in('id', [...new Set(ids.filter((id) => id !== null))])
  return new Map((data ?? []).map((agency) => [agency.id, agency.agency_name]))
}

/** Lists behind the admin dashboard cards. Row-level security limits them to admins. */
export const ADMIN_LISTS: Record<string, AdminList> = {
  guides: {
    title: 'Tour guides',
    searchLabel: 'Search by name',
    async load(supabase, { query, from, to }) {
      let request = supabase.from('tour_guides').select('id, tg_license_number, badge_languages, employment_type, verification_status, created_at', { count: 'exact' })
      if (query) {
        const { data } = await supabase.from('profiles').select('id').eq('role', 'tour_guide').ilike('full_name', like(query)).limit(500)
        request = request.in('id', (data ?? []).map((profile) => profile.id))
      }
      const { data, count } = await request.order('created_at', { ascending: false }).range(from, to)
      const profiles = await profilesById(supabase, (data ?? []).map((guide) => guide.id))
      return {
        total: count ?? 0,
        rows: (data ?? []).map((guide) => {
          const profile = profiles.get(guide.id)
          return {
            id: guide.id,
            title: profile?.full_name ?? 'Unnamed guide',
            detail: details(`License ${guide.tg_license_number}`, guide.badge_languages.join(', '), guide.employment_type.replace('_', ' '), profile?.phone, `Joined ${formatDate(guide.created_at)}`),
            href: guide.verification_status === 'verified' && profile?.account_status === 'active' ? `/guides/${guide.id}` : undefined,
            badge: { label: guide.verification_status, tone: REVIEW_TONES[guide.verification_status] },
            account: { id: guide.id, status: profile?.account_status ?? 'active' },
            review: guide.verification_status === 'pending' ? 'guide' : undefined,
          }
        }),
      }
    },
  },
  agencies: {
    title: 'Agencies',
    searchLabel: 'Search by agency name',
    async load(supabase, { query, from, to }) {
      let request = supabase.from('agencies').select('id, agency_name, registration_number, application_status, created_at', { count: 'exact' })
      if (query) request = request.ilike('agency_name', like(query))
      const { data, count } = await request.order('created_at', { ascending: false }).range(from, to)
      const profiles = await profilesById(supabase, (data ?? []).map((agency) => agency.id))
      return {
        total: count ?? 0,
        rows: (data ?? []).map((agency) => {
          const profile = profiles.get(agency.id)
          return {
            id: agency.id,
            title: agency.agency_name,
            detail: details(agency.registration_number ? `Registration ${agency.registration_number}` : 'No registration number', profile?.full_name && `Contact ${profile.full_name}`, profile?.phone, `Joined ${formatDate(agency.created_at)}`),
            href: agency.application_status === 'approved' && profile?.account_status === 'active' ? `/agencies/${agency.id}` : undefined,
            badge: { label: agency.application_status, tone: REVIEW_TONES[agency.application_status] },
            account: { id: agency.id, status: profile?.account_status ?? 'active' },
            review: agency.application_status === 'pending' ? 'agency' : undefined,
          }
        }),
      }
    },
  },
  guests: {
    title: 'Guests',
    searchLabel: 'Search by name',
    async load(supabase, { query, from, to }) {
      let request = supabase.from('profiles').select('id, full_name, phone, account_status, created_at', { count: 'exact' }).eq('role', 'explorer')
      if (query) request = request.ilike('full_name', like(query))
      const { data, count } = await request.order('created_at', { ascending: false }).range(from, to)
      const { data: explorers } = await supabase.from('explorers').select('id, country, travel_style').in('id', (data ?? []).map((guest) => guest.id))
      const explorerById = new Map((explorers ?? []).map((explorer) => [explorer.id, explorer]))
      return {
        total: count ?? 0,
        rows: (data ?? []).map((guest) => {
          const explorer = explorerById.get(guest.id)
          return {
            id: guest.id,
            title: guest.full_name ?? 'Unnamed guest',
            detail: details(explorer?.country, explorer?.travel_style && `${explorer.travel_style} traveler`, guest.phone, `Joined ${formatDate(guest.created_at)}`),
            account: { id: guest.id, status: guest.account_status },
          }
        }),
      }
    },
  },
  packages: {
    title: 'Tour packages',
    searchLabel: 'Search by title',
    async load(supabase, { query, featured, from, to }) {
      const { data: chosen } = await supabase.from('featured_packages').select('package_id, featured_until')
      const untilById = new Map((chosen ?? []).map((row) => [row.package_id, row.featured_until]))
      const today = malaysiaToday()
      let request = supabase.from('tour_packages').select('id, title, location, base_price_rmy, duration_hours, is_active, tg_id, agency_id, created_at', { count: 'exact' })
      if (query) request = request.ilike('title', like(query))
      if (featured) request = request.in('id', [...untilById.keys()])
      const { data, count } = await request.order('created_at', { ascending: false }).range(from, to)
      const [guides, agencies] = await Promise.all([
        profilesById(supabase, (data ?? []).map((pkg) => pkg.tg_id)),
        agencyNames(supabase, (data ?? []).map((pkg) => pkg.agency_id)),
      ])
      return {
        total: count ?? 0,
        rows: (data ?? []).map((pkg) => ({
          id: pkg.id,
          title: pkg.title,
          detail: details(untilById.has(pkg.id) && ((untilById.get(pkg.id) ?? today) < today ? 'Featured time is over' : pkg.is_active ? 'Featured on the home page' : 'Featured, but hidden while paused'), pkg.location, `RM ${ringgit.format(Number(pkg.base_price_rmy))}`, `${pkg.duration_hours}h`, `Hosted by ${guides.get(pkg.tg_id ?? '')?.full_name ?? agencies.get(pkg.agency_id ?? '') ?? 'unknown host'}`),
          href: pkg.is_active ? `/packages?q=${encodeURIComponent(pkg.title)}` : undefined,
          badge: pkg.is_active ? { label: 'published', tone: 'good' } : { label: 'paused', tone: 'warn' },
          feature: { published: pkg.is_active, featured: untilById.has(pkg.id) ? { until: untilById.get(pkg.id) ?? null } : null },
        })),
      }
    },
  },
  bookings: {
    title: 'Bookings',
    searchLabel: 'Search by tour title',
    async load(supabase, { query, from, to }) {
      let request = supabase.from('bookings').select('id, package_id, title, explorer_id, tg_id, agency_id, booking_date, num_pax, total_price_rmy, status, payment_status', { count: 'exact' })
      if (query) {
        const { data } = await supabase.from('tour_packages').select('id').ilike('title', like(query)).limit(500)
        request = request.in('package_id', (data ?? []).map((pkg) => pkg.id))
      }
      const { data, count } = await request.order('booking_date', { ascending: false }).range(from, to)
      const bookings = data ?? []
      const [people, agencies, { data: packages }] = await Promise.all([
        profilesById(supabase, bookings.flatMap((booking) => [booking.explorer_id, booking.tg_id])),
        agencyNames(supabase, bookings.map((booking) => booking.agency_id)),
        supabase.from('tour_packages').select('id, title').in('id', [...new Set(bookings.flatMap((booking) => booking.package_id ?? []))]),
      ])
      const titles = new Map((packages ?? []).map((pkg) => [pkg.id, pkg.title]))
      return {
        total: count ?? 0,
        rows: bookings.map((booking) => ({
          id: booking.id,
          title: booking.title ?? titles.get(booking.package_id ?? '') ?? 'Tour package',
          detail: details(
            formatDate(booking.booking_date),
            `${people.get(booking.explorer_id)?.full_name ?? 'Guest'}, ${booking.num_pax} ${booking.num_pax === 1 ? 'guest' : 'guests'}`,
            `Hosted by ${people.get(booking.tg_id ?? '')?.full_name ?? agencies.get(booking.agency_id ?? '') ?? 'unknown host'}`,
            `RM ${ringgit.format(Number(booking.total_price_rmy))} ${booking.payment_status}`,
          ),
          badge: { label: booking.status, tone: BOOKING_TONES[booking.status] },
        })),
      }
    },
  },
  stories: {
    title: 'Trip stories',
    searchLabel: 'Search by title',
    async load(supabase, { query, from, to }) {
      // Private stories are nobody else's business.
      let request = supabase.from('trip_stories').select('id, title, author_id, author_name, visibility, is_hidden, photos, created_at', { count: 'exact' }).in('visibility', ['link', 'public'])
      if (query) request = request.ilike('title', like(query))
      const { data, count } = await request.order('created_at', { ascending: false }).range(from, to)
      const authors = await profilesById(supabase, (data ?? []).map((story) => story.author_id))
      return {
        total: count ?? 0,
        rows: (data ?? []).map((story) => ({
          id: story.id,
          title: story.title,
          detail: details(`By ${authors.get(story.author_id)?.full_name ?? 'a guest'}, shown as ${story.author_name}`, `${story.photos.length} ${story.photos.length === 1 ? 'photo' : 'photos'}`, formatDate(story.created_at)),
          href: story.is_hidden ? undefined : `/stories/${story.id}`,
          badge: story.is_hidden ? { label: 'hidden', tone: 'bad' } : story.visibility === 'public' ? { label: 'public', tone: 'good' } : { label: 'link only', tone: 'warn' },
          story: { hidden: story.is_hidden },
        })),
      }
    },
  },
  review: {
    title: 'Needs review',
    searchLabel: 'Search by name',
    async load(supabase, { query, from, to }) {
      const [{ data: guides }, { data: agencies }] = await Promise.all([
        supabase.from('tour_guides').select('id, tg_license_number, badge_languages, created_at').eq('verification_status', 'pending'),
        supabase.from('agencies').select('id, agency_name, registration_number, created_at').eq('application_status', 'pending'),
      ])
      const profiles = await profilesById(supabase, [...(guides ?? []), ...(agencies ?? [])].map((item) => item.id))
      const waiting = [
        ...(guides ?? []).map((guide) => ({ createdAt: guide.created_at, row: { id: guide.id, title: profiles.get(guide.id)?.full_name ?? 'Unnamed guide', detail: details('Tour guide', `License ${guide.tg_license_number}`, guide.badge_languages.join(', '), profiles.get(guide.id)?.phone, `Waiting since ${formatDate(guide.created_at)}`), review: 'guide' } as AdminRow })),
        ...(agencies ?? []).map((agency) => ({ createdAt: agency.created_at, row: { id: agency.id, title: agency.agency_name, detail: details('Agency', agency.registration_number ? `Registration ${agency.registration_number}` : 'No registration number', profiles.get(agency.id)?.phone, `Waiting since ${formatDate(agency.created_at)}`), review: 'agency' } as AdminRow })),
      ]
        .filter(({ row }) => row.title.toLowerCase().includes(query.toLowerCase()))
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      return { total: waiting.length, rows: waiting.slice(from, to + 1).map(({ row }) => row) }
    },
  },
  corrections: {
    title: 'Job corrections',
    searchLabel: 'Search by job',
    async load(supabase, { query, from, to }) {
      let request = supabase.from('job_corrections').select('id, tour_guide_id, agency_id, booking_id, job_title, job_date, previous_status, earnings_rmy, was_paid, reason, created_at, flagged_at, flag_note, undone_at', { count: 'exact' })
      if (query) request = request.ilike('job_title', like(query))
      // Reviews agencies asked for come first, then the newest.
      const { data, count } = await request.order('flagged_at', { ascending: false, nullsFirst: false }).order('created_at', { ascending: false }).range(from, to)
      const rows = data ?? []
      const [guides, agencies] = await Promise.all([
        profilesById(supabase, rows.map((row) => row.tour_guide_id)),
        agencyNames(supabase, rows.map((row) => row.agency_id)),
      ])
      return {
        total: count ?? 0,
        rows: rows.map((row) => ({
          id: row.id,
          title: row.job_title || 'Job',
          detail: details(
            `${guides.get(row.tour_guide_id)?.full_name ?? 'Tour guide'} marked it cancelled on ${formatDate(row.created_at)}`,
            row.booking_id ? 'Booking' : 'Agency job',
            `job on ${formatDate(row.job_date)}`,
            `was ${row.previous_status}`,
            `RM ${ringgit.format(Number(row.earnings_rmy))}`,
            row.was_paid && 'guest had paid',
            row.agency_id && (agencies.get(row.agency_id) ?? 'Agency'),
          ),
          body: [`Guide's reason: ${row.reason}`, row.flag_note && `Agency's note: ${row.flag_note}`].filter(Boolean).join('\n'),
          badge: row.undone_at
            ? { label: 'Undone', tone: 'good' as const }
            : row.flagged_at ? { label: 'Review requested', tone: 'warn' as const } : { label: 'Cancelled', tone: 'bad' as const },
          correction: { undone: row.undone_at !== null },
        })),
      }
    },
  },
  payments: {
    title: 'Overdue guide payments',
    searchLabel: 'Search by job',
    async load(supabase, { query, from, to }) {
      const today = malaysiaToday()
      let request = supabase.from('guide_job_payments').select('id, tour_guide_id, agency_id, booking_id, request_id, past_job_id, job_title, job_date, amount_rmy, due_on, note', { count: 'exact' })
        .eq('status', 'unpaid')
        .lt('due_on', today)
      if (query) request = request.ilike('job_title', like(query))
      const { data, count } = await request.order('due_on', { ascending: true }).range(from, to)
      const rows = data ?? []
      const bookingIds = rows.flatMap((row) => row.booking_id ?? [])
      const requestIds = rows.flatMap((row) => row.request_id ?? [])
      const [guides, agencies, { data: bookings }, { data: requests }] = await Promise.all([
        profilesById(supabase, rows.map((row) => row.tour_guide_id)),
        agencyNames(supabase, rows.map((row) => row.agency_id)),
        supabase.from('bookings').select('id, status').in('id', bookingIds),
        supabase.from('agency_guide_requests').select('id, status').in('id', requestIds),
      ])
      const cancelled = new Set([...(bookings ?? []).filter((job) => job.status === 'cancelled'), ...(requests ?? []).filter((job) => job.status === 'cancelled')].map((job) => job.id))
      return {
        total: count ?? 0,
        rows: rows.map((row) => {
          const late = Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${row.due_on}T00:00:00Z`)) / 86_400_000)
          const jobCancelled = cancelled.has(row.booking_id ?? row.request_id ?? '')
          return {
            id: row.id,
            title: row.job_title || 'Job',
            detail: details(
              guides.get(row.tour_guide_id)?.full_name ?? 'Tour guide',
              row.booking_id ? 'Booking' : row.request_id ? 'Agency job' : 'Job the guide added',
              row.agency_id && `owed by ${agencies.get(row.agency_id) ?? 'agency'}`,
              `job on ${formatDate(row.job_date)}`,
              `due ${formatDate(row.due_on)}`,
              `RM ${ringgit.format(Number(row.amount_rmy))}`,
            ),
            body: row.note ? `Guide's note: ${row.note}` : undefined,
            badge: jobCancelled
              ? { label: 'Job since cancelled', tone: 'good' as const }
              : { label: `${late} ${late === 1 ? 'day' : 'days'} overdue`, tone: 'bad' as const },
          }
        }),
      }
    },
  },
  messages: {
    title: 'Contact messages',
    searchLabel: 'Search by name or email',
    async load(supabase, { query, from, to }) {
      let request = supabase.from('contact_messages').select('id, name, email, topic, message, status, created_at', { count: 'exact' })
      if (query) request = request.or(`name.ilike.${like(query)},email.ilike.${like(query)}`)
      const { data, count } = await request.order('status', { ascending: false }).order('created_at', { ascending: false }).range(from, to)
      return {
        total: count ?? 0,
        rows: (data ?? []).map((message) => ({
          id: message.id,
          title: message.name,
          detail: details(message.email, contactTopicLabel(message.topic), formatDate(message.created_at)),
          body: message.message,
          badge: message.status === 'new' ? { label: 'New', tone: 'warn' as const } : { label: 'Handled', tone: 'good' as const },
          contact: { handled: message.status === 'handled', email: message.email },
        })),
      }
    },
  },
  accounts: {
    title: 'Accounts',
    searchLabel: 'Search by name',
    async load(supabase, { query, status, from, to }) {
      let request = supabase.from('profiles').select('id, role, full_name, phone, account_status, status_reason, created_at', { count: 'exact' })
      if (query) request = request.ilike('full_name', like(query))
      if (status) request = request.eq('account_status', status)
      const { data, count } = await request.order('created_at', { ascending: false }).range(from, to)
      // Agencies sign up with a business name only, so their profile has no full_name.
      const agencies = await agencyNames(supabase, (data ?? []).filter((profile) => profile.role === 'agency').map((profile) => profile.id))
      return {
        total: count ?? 0,
        rows: (data ?? []).map((profile) => ({
          id: profile.id,
          title: profile.full_name?.trim() || agencies.get(profile.id)?.trim() || 'Unnamed account',
          detail: details(ROLE_LABELS[profile.role], profile.phone, profile.status_reason, `Joined ${formatDate(profile.created_at)}`),
          // Administrators cannot be suspended or banned here.
          account: profile.role === 'admin' ? undefined : { id: profile.id, status: profile.account_status },
        })),
      }
    },
  },
}
