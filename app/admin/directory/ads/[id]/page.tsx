import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { connection } from 'next/server'
import { ArrowLeft } from 'lucide-react'
import { AppHeader } from '@/components/app-header'
import { BUSINESS_PHOTOS_BUCKET } from '@/lib/directory'
import { getSupabase, getViewer, getViewerProfile } from '@/lib/supabase/session'
import { AdForm } from '../../ad-form'
import { DeleteButton } from '../../controls'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }

export default async function EditAdPage({ params, searchParams }: Props) {
  await connection()
  const [{ id }, { saved }, user] = await Promise.all([params, searchParams, getViewer()])
  if (!user) redirect(`/auth/login?next=${encodeURIComponent(`/admin/directory/ads/${id}`)}`)
  if ((await getViewerProfile())?.role !== 'admin') redirect('/onboarding')
  if (!UUID.test(id)) notFound()

  const supabase = await getSupabase()
  const [{ data: ad }, { data: businesses }] = await Promise.all([
    supabase.from('directory_ads').select('placement, title, body, cta_label, business_id, link_url, image_path, starts_on, ends_on, is_active, position, advertiser, note').eq('id', id).maybeSingle(),
    supabase.from('businesses').select('id, name').eq('is_published', true).order('name'),
  ])
  if (!ad) notFound()
  const { image_path: imagePath, ...fields } = ad
  const image = imagePath ? { path: imagePath, url: supabase.storage.from(BUSINESS_PHOTOS_BUCKET).getPublicUrl(imagePath).data.publicUrl } : null

  return (
    <div className="min-h-screen bg-canvas text-body">
      <AppHeader />
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <Link href="/admin/directory?tab=ads" className="inline-flex items-center gap-2 text-sm text-quiet hover:text-ink"><ArrowLeft className="h-4 w-4" /> Adverts</Link>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
          <h1 className="text-3xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>{ad.title}</h1>
          <div className="flex flex-col items-end gap-1"><DeleteButton kind="ad" id={id} name={ad.title} after="/admin/directory?tab=ads" /></div>
        </div>
        {saved === '1' && <p role="status" className="mt-4 rounded-2xl bg-good px-4 py-3 text-sm text-leaf">Advert added.</p>}
        <AdForm key={JSON.stringify(ad)} id={id} initial={{ ...fields, image }} businesses={businesses ?? []} />
      </main>
    </div>
  )
}
