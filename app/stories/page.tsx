import Link from 'next/link'
import { Suspense } from 'react'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'
import { StoryCard } from '@/components/story-card'
import { getStoryFeed } from '@/lib/supabase/stories'

export const metadata = { title: 'Trip stories · Beyond Tropics', description: 'Photos and stories from trips around Malaysia with local guides.' }

type SearchParams = Promise<{ page?: string | string[] }>

export default function StoriesPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="min-h-screen bg-canvas text-body">
      <SiteHeader />
      <main className="mx-auto min-h-[60vh] max-w-6xl px-4 py-10 sm:px-6">
        <h1 className="text-3xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Trip stories</h1>
        <p className="mt-2 text-sm text-quiet">Told by guests after a trip with one of our guides or agencies.</p>
        <Suspense fallback={<div className="skeleton mt-8 h-96" />}><Feed searchParams={searchParams} /></Suspense>
      </main>
      <SiteFooter />
    </div>
  )
}

async function Feed({ searchParams }: { searchParams: SearchParams }) {
  const page = Math.min(500, Math.max(1, Math.trunc(Number((await searchParams).page)) || 1))
  const { stories, hasMore } = await getStoryFeed(page)
  return (
    <>
      {stories.length ? <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{stories.map((story) => <StoryCard key={story.id} story={story} />)}</div> : (
        <div className="mt-8 border-y border-dashed border-line py-14 text-center">
          <p className="font-medium text-ink">{page > 1 ? 'No more stories' : 'No stories yet'}</p>
          <p className="mt-1 text-sm text-quiet">After a trip, open it from your messages and choose “Tell the story”.</p>
        </div>
      )}
      {(page > 1 || hasMore) && (
        <nav aria-label="Pages" className="mt-8 flex justify-between text-sm font-medium text-leaf">
          {page > 1 ? <Link href={`/stories?page=${page - 1}`} className="hover:underline">Newer stories</Link> : <span />}
          {hasMore && <Link href={`/stories?page=${page + 1}`} className="hover:underline">Older stories</Link>}
        </nav>
      )}
    </>
  )
}
