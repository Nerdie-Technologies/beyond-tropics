import Link from 'next/link'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { ArrowLeft } from 'lucide-react'
import { AppHeader } from '@/components/app-header'
import { getSupabase, getViewer, getViewerProfile } from '@/lib/supabase/session'
import { BusinessForm, EMPTY_BUSINESS } from '../business-form'

export default async function NewBusinessPage() {
  await connection()
  const user = await getViewer()
  if (!user) redirect('/auth/login?next=%2Fadmin%2Fdirectory%2Fnew')
  if ((await getViewerProfile())?.role !== 'admin') redirect('/onboarding')
  const supabase = await getSupabase()
  const { data: categories } = await supabase.from('business_categories').select('id, name').order('position').order('name')

  return (
    <div className="min-h-screen bg-canvas text-body">
      <AppHeader />
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <Link href="/admin/directory" className="inline-flex items-center gap-2 text-sm text-quiet hover:text-ink"><ArrowLeft className="h-4 w-4" /> Local business directory</Link>
        <h1 className="mt-4 text-3xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Add a business</h1>
        <p className="mt-1 text-sm text-quiet">It stays a draft until you tick Published.</p>
        <BusinessForm id={null} initial={EMPTY_BUSINESS} categories={categories ?? []} />
      </main>
    </div>
  )
}
