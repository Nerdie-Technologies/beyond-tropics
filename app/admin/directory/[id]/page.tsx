import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { connection } from 'next/server'
import { ArrowLeft } from 'lucide-react'
import { AppHeader } from '@/components/app-header'
import { BUSINESS_PHOTOS_BUCKET } from '@/lib/directory'
import { getSupabase, getViewer, getViewerProfile } from '@/lib/supabase/session'
import { BusinessForm } from '../business-form'
import { DeleteButton } from '../controls'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const COLUMNS = 'id, slug, name, category_id, tagline, description, location, area, address, phone, whatsapp, email, website, instagram, opening_hours, price_level, muslim_friendly, logo_path, cover_path, photos, is_published'

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }

export default async function EditBusinessPage({ params, searchParams }: Props) {
  await connection()
  const [{ id }, { saved }, user] = await Promise.all([params, searchParams, getViewer()])
  if (!user) redirect(`/auth/login?next=${encodeURIComponent(`/admin/directory/${id}`)}`)
  if ((await getViewerProfile())?.role !== 'admin') redirect('/onboarding')
  if (!UUID.test(id)) notFound()

  const supabase = await getSupabase()
  const [{ data: business }, { data: categories }] = await Promise.all([
    supabase.from('businesses').select(COLUMNS).eq('id', id).maybeSingle(),
    supabase.from('business_categories').select('id, name').order('position').order('name'),
  ])
  if (!business) notFound()
  const storage = supabase.storage.from(BUSINESS_PHOTOS_BUCKET)
  const photo = (path: string | null) => (path ? { path, url: storage.getPublicUrl(path).data.publicUrl } : null)
  const { logo_path: logoPath, cover_path: coverPath, photos, id: businessId, ...fields } = business

  return (
    <div className="min-h-screen bg-canvas text-body">
      <AppHeader />
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <Link href="/admin/directory" className="inline-flex items-center gap-2 text-sm text-quiet hover:text-ink"><ArrowLeft className="h-4 w-4" /> Local business directory</Link>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>{business.name}</h1>
            <p className="mt-1 text-sm text-quiet">{business.is_published ? <Link href={`/directory/${business.slug}`} className="text-leaf hover:underline">Open the public page</Link> : 'Draft: not shown in the directory yet.'}</p>
          </div>
          <div className="flex flex-col items-end gap-1"><DeleteButton kind="business" id={business.id} name={business.name} after="/admin/directory" /></div>
        </div>
        {saved === '1' && <p role="status" className="mt-4 rounded-2xl bg-good px-4 py-3 text-sm text-leaf">Business added.</p>}
        <BusinessForm
          key={JSON.stringify(business)}
          id={businessId}
          initial={{ ...fields, logo: photo(logoPath), cover: photo(coverPath), photos: photos.flatMap((path) => photo(path) ?? []) }}
          categories={categories ?? []}
        />
      </main>
    </div>
  )
}
