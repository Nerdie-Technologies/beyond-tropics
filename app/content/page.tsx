import Link from 'next/link'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { FilePlus2, Star, Users } from 'lucide-react'
import { AppHeader } from '@/components/app-header'
import { inputClass, outlineClass, primaryClass } from '@/components/form-classes'
import { CONTENT_KINDS, formatPostDate, isScheduled, KIND_INFO, STATUS_LABELS, type ContentStatus } from '@/lib/content/kinds'
import { getContentRole, getSupabase, getViewer } from '@/lib/supabase/session'
import { createPost } from './actions'

export const metadata = { title: 'Content · Beyond Tropics' }

const STATUSES: ContentStatus[] = ['draft', 'review', 'published', 'archived']
const TONES: Record<ContentStatus, string> = { draft: 'bg-inset text-soft', review: 'bg-warn text-amber', published: 'bg-good text-leaf', archived: 'bg-inset text-quiet' }
const PAGE_SIZE = 30

type Props = { searchParams: Promise<{ status?: string | string[]; page?: string | string[]; error?: string | string[] }> }

export default async function ContentPage({ searchParams }: Props) {
  await connection()
  const [search, supabase, user] = await Promise.all([searchParams, getSupabase(), getViewer()])
  if (!user) redirect('/auth/login?next=%2Fcontent')
  const role = await getContentRole()
  if (!role) return <NotAWriter />

  const status = STATUSES.find((value) => value === search.status) ?? null
  const page = Math.max(1, Math.trunc(Number(search.page)) || 1)
  const from = (page - 1) * PAGE_SIZE
  let request = supabase.from('content_posts').select('id, kind, title, slug, status, published_at, updated_at, byline, is_featured', { count: 'exact' })
  if (status) request = request.eq('status', status)
  const { data: posts, count } = await request.order('updated_at', { ascending: false }).range(from, from + PAGE_SIZE - 1)
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE))
  const href = (next: { status?: ContentStatus | null; page?: number }) => {
    const params = new URLSearchParams()
    const nextStatus = next.status === undefined ? status : next.status
    if (nextStatus) params.set('status', nextStatus)
    if (next.page && next.page > 1) params.set('page', String(next.page))
    return `/content${params.size ? `?${params}` : ''}`
  }

  return (
    <div className="min-h-screen bg-canvas text-body">
      <AppHeader />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Content</h1>
            <p className="mt-1 text-sm text-quiet">
              {role === 'contributor' ? 'Write drafts and send them for review. An editor publishes them.' : 'Write, review and publish articles, reviews, spotlights, history, tips and updates.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/articles" className={outlineClass}>View the public pages</Link>
            {role === 'admin' && <Link href="/content/contributors" className={outlineClass}><Users className="h-4 w-4" /> Contributors</Link>}
          </div>
        </div>

        <form action={createPost} className="glass-panel mt-6 flex flex-wrap items-end gap-3 p-4">
          <label className="block min-w-56 flex-1 space-y-1.5 text-xs font-medium text-soft">
            <span>Start a new</span>
            <select name="kind" defaultValue="article" className={inputClass}>
              {CONTENT_KINDS.map((kind) => <option key={kind} value={kind}>{KIND_INFO[kind].label}</option>)}
            </select>
          </label>
          <button type="submit" className={primaryClass}><FilePlus2 className="h-4 w-4" /> New post</button>
          {search.error === 'create' && <p role="alert" className="w-full text-sm text-danger">The post could not be started. Refresh the page and try again.</p>}
        </form>

        <nav aria-label="Status" className="mt-6 flex flex-wrap gap-2">
          {[null, ...STATUSES].map((value) => (
            <Link key={value ?? 'all'} href={href({ status: value, page: 1 })} aria-current={value === status ? 'true' : undefined} className="press rounded-full border border-line bg-surface px-4 py-1.5 text-sm text-body hover:border-leaf aria-[current]:border-leaf aria-[current]:bg-good aria-[current]:text-leaf">
              {value ? STATUS_LABELS[value] : 'All'}
            </Link>
          ))}
        </nav>

        <section className="glass-panel mt-4">
          {posts?.length ? (
            <ul className="divide-y divide-line">
              {posts.map((post) => {
                const scheduled = isScheduled(post.status, post.published_at)
                return (
                  <li key={post.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                    <div className="min-w-0">
                      <Link href={`/content/${post.id}`} className="font-medium text-ink hover:text-leaf">{post.title}</Link>
                      <p className="mt-1 text-sm text-quiet">
                        {[KIND_INFO[post.kind].label, post.byline, scheduled && post.published_at ? `Goes live ${formatPostDate(post.published_at)}` : post.published_at ? `Published ${formatPostDate(post.published_at)}` : `Edited ${formatPostDate(post.updated_at)}`].join(' · ')}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {post.is_featured && <span title="Featured" className="text-amber"><Star className="h-4 w-4 fill-current" /><span className="sr-only">Featured</span></span>}
                      <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${scheduled ? 'bg-warn text-amber' : TONES[post.status]}`}>{scheduled ? 'Scheduled' : STATUS_LABELS[post.status]}</span>
                    </div>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="px-5 py-12 text-center text-sm text-quiet">{status ? `Nothing is ${STATUS_LABELS[status].toLowerCase()} right now.` : 'No posts yet. Start one above.'}</p>
          )}
        </section>

        {pages > 1 && (
          <nav aria-label="Pages" className="mt-6 flex justify-between text-sm font-medium text-leaf">
            {page > 1 ? <Link href={href({ page: page - 1 })} className="hover:underline">Previous</Link> : <span />}
            <span className="text-quiet">Page {page} of {pages}</span>
            {page < pages ? <Link href={href({ page: page + 1 })} className="hover:underline">Next</Link> : <span />}
          </nav>
        )}
      </main>
    </div>
  )
}

function NotAWriter() {
  return (
    <div className="min-h-screen bg-canvas text-body">
      <AppHeader />
      <main className="mx-auto max-w-xl px-4 py-16 text-center sm:px-6">
        <h1 className="text-2xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Writing for Beyond Tropics</h1>
        <p className="mt-3 text-sm text-quiet">Only administrators and invited contributors can write posts. Ask an administrator to add your account.</p>
        <Link href="/articles" className={`${outlineClass} mt-6`}>Read the articles</Link>
      </main>
    </div>
  )
}
