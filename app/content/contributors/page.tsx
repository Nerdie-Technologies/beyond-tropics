import Link from 'next/link'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { ArrowLeft } from 'lucide-react'
import { AppHeader } from '@/components/app-header'
import { getSupabase, getViewer, getViewerProfile } from '@/lib/supabase/session'
import { formatPostDate } from '@/lib/content/kinds'
import { AddContributorForm, ContributorControls } from './contributor-forms'

export const metadata = { title: 'Contributors · Beyond Tropics' }

export default async function ContributorsPage() {
  await connection()
  const [supabase, user] = await Promise.all([getSupabase(), getViewer()])
  if (!user) redirect('/auth/login?next=%2Fcontent%2Fcontributors')
  if ((await getViewerProfile())?.role !== 'admin') redirect('/content')

  const { data: contributors } = await supabase.from('content_contributors').select('user_id, can_publish, created_at').order('created_at', { ascending: false })
  const ids = (contributors ?? []).map((item) => item.user_id)
  const { data: profiles } = ids.length ? await supabase.from('profiles').select('id, full_name, role').in('id', ids) : { data: [] }
  const byId = new Map((profiles ?? []).map((profile) => [profile.id, profile]))

  return (
    <div className="min-h-screen bg-canvas text-body">
      <AppHeader />
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <Link href="/content" className="inline-flex items-center gap-2 text-sm text-quiet hover:text-ink"><ArrowLeft className="h-4 w-4" /> All posts</Link>
        <h1 className="mt-4 text-3xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Contributors</h1>
        <p className="mt-2 text-sm text-quiet">Contributors write drafts and send them for review. Editors can also publish. Administrators can always do both.</p>
        <AddContributorForm />
        <section className="glass-panel mt-6">
          {contributors?.length ? (
            <ul className="divide-y divide-line">
              {contributors.map((item) => {
                const profile = byId.get(item.user_id)
                return (
                  <li key={item.user_id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                    <div>
                      <p className="font-medium text-ink">{profile?.full_name ?? 'Unnamed account'}</p>
                      <p className="mt-1 text-sm text-quiet">{item.can_publish ? 'Editor' : 'Contributor'} · added {formatPostDate(item.created_at)}</p>
                    </div>
                    <ContributorControls userId={item.user_id} canPublish={item.can_publish} />
                  </li>
                )
              })}
            </ul>
          ) : <p className="px-5 py-10 text-center text-sm text-quiet">Nobody has been added yet.</p>}
        </section>
      </main>
    </div>
  )
}
