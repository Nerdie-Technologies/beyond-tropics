import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { connection } from 'next/server'
import { ArrowLeft } from 'lucide-react'
import { AppHeader } from '@/components/app-header'
import { isScheduled } from '@/lib/content/kinds'
import { getSiteOrigin } from '@/lib/site-origin'
import { getContentRole, getSupabase, getViewer } from '@/lib/supabase/session'
import { PostEditor } from './post-editor'

export const metadata = { title: 'Edit post · Beyond Tropics', robots: { index: false } }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default async function EditPostPage({ params }: { params: Promise<{ id: string }> }) {
  await connection()
  const [{ id }, supabase, user] = await Promise.all([params, getSupabase(), getViewer()])
  if (!user) redirect(`/auth/login?next=${encodeURIComponent(`/content/${id}`)}`)
  if (!UUID.test(id)) notFound()
  const [role, { data: post }, origin] = await Promise.all([
    getContentRole(),
    supabase.from('content_posts').select('*').eq('id', id).maybeSingle(),
    getSiteOrigin(),
  ])
  if (!role) redirect('/content')
  if (!post) notFound()
  const canPublish = role !== 'contributor'
  const locked = !canPublish && (post.author_id !== user.id || post.status === 'published' || post.status === 'archived')

  return (
    <div className="min-h-screen bg-canvas text-body">
      <AppHeader />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <Link href="/content" className="inline-flex items-center gap-2 text-sm text-quiet hover:text-ink"><ArrowLeft className="h-4 w-4" /> All posts</Link>
        <PostEditor
          origin={origin}
          canPublish={canPublish}
          locked={locked}
          scheduled={isScheduled(post.status, post.published_at)}
          post={{
            id: post.id,
            kind: post.kind,
            slug: post.slug,
            title: post.title === 'Untitled' ? '' : post.title,
            excerpt: post.excerpt,
            body: post.body,
            coverPath: post.cover_path ?? '',
            coverAlt: post.cover_alt,
            location: post.location,
            tags: post.tags,
            byline: post.byline,
            businessName: post.business_name,
            businessAddress: post.business_address,
            businessUrl: post.business_url,
            rating: post.rating,
            status: post.status,
            publishedAt: post.published_at,
            isFeatured: post.is_featured,
            reviewNote: post.review_note,
          }}
        />
      </main>
    </div>
  )
}
