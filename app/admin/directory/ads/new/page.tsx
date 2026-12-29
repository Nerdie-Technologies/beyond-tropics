import Link from 'next/link'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { ArrowLeft } from 'lucide-react'
import { AppHeader } from '@/components/app-header'
import { malaysiaToday } from '@/lib/guide-analytics'
import { getSupabase, getViewer, getViewerProfile } from '@/lib/supabase/session'
import { AdForm, emptyAd } from '../../ad-form'

export default async function NewAdPage() {
  await connection()
  const user = await getViewer()
  if (!user) redirect('/auth/login?next=%2Fadmin%2Fdirectory%2Fads%2Fnew')
  if ((await getViewerProfile())?.role !== 'admin') redirect('/onboarding')
  const supabase = await getSupabase()
  const { data: businesses } = await supabase.from('businesses').select('id, name').eq('is_published', true).order('name')

  return (
    <div className="min-h-screen text-body">
      <AppHeader />
      <main className="page-shell py-8">
        <Link href="/admin/directory?tab=ads" className="inline-flex items-center gap-2 text-sm text-quiet hover:text-ink"><ArrowLeft className="h-4 w-4" /> Adverts</Link>
        <h1 className="type-h1 mt-4 text-ink">New advert</h1>
        <AdForm id={null} initial={emptyAd(malaysiaToday())} businesses={businesses ?? []} />
      </main>
    </div>
  )
}
