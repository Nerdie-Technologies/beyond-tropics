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
    <div className="min-h-screen text-body">
      <SiteHeader />
      <main className="page-shell min-h-[60vh] py-10">
        <h1 className="type-h1 text-ink">Trip stories</h1>
        <p className="type-lead mt-2 max-w-3xl text-soft">Told by guests after a trip with one of our guides or agencies.</p>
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
      {stories.length ? <div className="card-grid mt-8">{stories.map((story) => <StoryCard key={story.id} story={story} />)}</div> : (
        <div className="mt-8 border-y border-dashed border-line py-16 text-center">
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
