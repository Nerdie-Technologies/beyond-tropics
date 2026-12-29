import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import { PostCard } from '@/components/post-card'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'
import { CONTENT_KINDS, KIND_INFO, kindFromParam, type ContentKind } from '@/lib/content/kinds'
import { getFeaturedPosts, getPostFeed } from '@/lib/supabase/content'

type SearchParams = Promise<{ type?: string | string[]; tag?: string | string[]; page?: string | string[] }>

export const metadata: Metadata = {
  title: 'Articles, reviews and travel tips · Beyond Tropics',
  description: 'Local business reviews, spotlights, history, travel tips and updates from around Malaysia.',
}

export default function ArticlesPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="min-h-screen bg-canvas text-body">
      <SiteHeader />
      <main className="mx-auto min-h-[60vh] max-w-6xl px-4 py-10 sm:px-6">
        <h1 className="text-3xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Articles</h1>
        <p className="mt-2 text-sm text-quiet">Local businesses, people, history and practical tips from around Malaysia.</p>
        <Suspense fallback={<div className="skeleton mt-8 h-96" />}><Feed searchParams={searchParams} /></Suspense>
      </main>
      <SiteFooter />
    </div>
  )
}

const tagParam = (value: string | string[] | undefined) => (typeof value === 'string' ? value.trim().toLowerCase().slice(0, 40) : '') || null

async function Feed({ searchParams }: { searchParams: SearchParams }) {
  const search = await searchParams
  const kind = kindFromParam(typeof search.type === 'string' ? search.type : undefined)
  const tag = tagParam(search.tag)
  const page = Math.min(500, Math.max(1, Math.trunc(Number(search.page)) || 1))
  const showFeatured = !kind && !tag && page === 1
  const [{ posts, hasMore }, featured] = await Promise.all([getPostFeed(page, kind, tag), showFeatured ? getFeaturedPosts(3) : []])
  const featuredIds = new Set(featured.map((post) => post.id))
  const rest = posts.filter((post) => !featuredIds.has(post.id))
  const href = (next: { kind?: ContentKind | null; page?: number }) => {
    const params = new URLSearchParams()
    const nextKind = next.kind === undefined ? kind : next.kind
    if (nextKind) params.set('type', KIND_INFO[nextKind].param)
    if (tag && next.kind === undefined) params.set('tag', tag)
    if (next.page && next.page > 1) params.set('page', String(next.page))
    return `/articles${params.size ? `?${params}` : ''}`
  }

  return (
    <>
      <nav aria-label="Kinds of post" className="mt-6 flex flex-wrap gap-2">
        {[null, ...CONTENT_KINDS].map((value) => (
          <Link key={value ?? 'all'} href={href({ kind: value, page: 1 })} aria-current={value === kind && !tag ? 'true' : undefined} className="press rounded-full border border-line bg-surface px-4 py-1.5 text-sm text-body hover:border-leaf aria-[current]:border-leaf aria-[current]:bg-good aria-[current]:text-leaf">
            {value ? KIND_INFO[value].plural : 'Everything'}
          </Link>
        ))}
      </nav>
      {kind && <p className="mt-4 text-sm text-quiet">{KIND_INFO[kind].detail}</p>}
      {tag && <p className="mt-4 text-sm text-quiet">Tagged “{tag}” · <Link href={href({ kind, page: 1 })} className="font-medium text-leaf hover:underline">Show all</Link></p>}

      {featured.length > 0 && (
        <section aria-labelledby="featured-title" className="mt-8">
          <h2 id="featured-title" className="sr-only">Featured</h2>
          <div className="grid gap-5 md:grid-cols-3">{featured.map((post) => <PostCard key={post.id} post={post} large />)}</div>
        </section>
      )}

      {rest.length ? <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{rest.map((post) => <PostCard key={post.id} post={post} />)}</div> : !featured.length && (
        <div className="mt-8 border-y border-dashed border-line py-14 text-center">
          <p className="font-medium text-ink">{page > 1 ? 'No more posts' : 'Nothing here yet'}</p>
          <p className="mt-1 text-sm text-quiet">New articles, reviews and tips will appear here.</p>
        </div>
      )}

      {(page > 1 || hasMore) && (
        <nav aria-label="Pages" className="mt-8 flex justify-between text-sm font-medium text-leaf">
          {page > 1 ? <Link href={href({ page: page - 1 })} className="hover:underline">Newer posts</Link> : <span />}
          {hasMore && <Link href={href({ page: page + 1 })} className="hover:underline">Older posts</Link>}
        </nav>
      )}
    </>
  )
}
