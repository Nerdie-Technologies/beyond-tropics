import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { MapPin } from 'lucide-react'
import { ShareButtons } from '@/components/share-buttons'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'
import { outlineClass } from '@/components/form-classes'
import { getSiteOrigin } from '@/lib/site-origin'
import { getStory } from '@/lib/supabase/stories'
import { formatDate } from '@/lib/trip-types'

type Props = { params: Promise<{ id: string }> }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  const story = UUID.test(id) ? await getStory(id) : null
  if (!story) return { title: 'Trip story · Beyond Tropics', robots: { index: false } }
  const description = story.body.slice(0, 160) || `A trip${story.location ? ` in ${story.location}` : ''} by ${story.author_name}.`
  return {
    title: `${story.title} · Beyond Tropics`,
    description,
    // A story shared only by link stays out of search results.
    robots: story.visibility === 'public' ? undefined : { index: false },
    openGraph: { title: story.title, description, type: 'article', images: story.photos.slice(0, 1) },
    twitter: { card: 'summary_large_image' },
  }
}

export default function StoryPage({ params }: Props) {
  return (
    <div className="min-h-screen bg-canvas text-body">
      <SiteHeader />
      <main className="mx-auto min-h-[60vh] max-w-3xl px-4 py-10 sm:px-6">
        <Suspense fallback={<div className="skeleton h-[32rem]" />}><StoryContent params={params} /></Suspense>
      </main>
      <SiteFooter />
    </div>
  )
}

async function StoryContent({ params }: Props) {
  const { id } = await params
  const [story, origin] = await Promise.all([UUID.test(id) ? getStory(id) : null, getSiteOrigin()])
  if (!story) notFound()
  const [cover, ...rest] = story.photos
  const host = story.host_id && story.host_name ? { href: story.host_kind === 'agency' ? `/agencies/${story.host_id}` : `/guides/${story.host_id}`, name: story.host_name } : null

  return (
    <article>
      <h1 className="text-3xl font-semibold leading-tight text-ink sm:text-4xl" style={{ fontFamily: 'var(--font-fraunces)' }}>{story.title}</h1>
      <p className="mt-3 text-sm text-quiet">By {story.author_name} · {[story.location, formatDate(story.trip_date)].filter(Boolean).join(' · ')}</p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {cover && <img src={cover} alt={`${story.title}, photo 1`} className="mt-6 max-h-[70vh] w-full rounded-3xl bg-inset object-cover" />}
      {story.body && <p className="mt-6 whitespace-pre-wrap break-words text-base leading-7 text-body">{story.body}</p>}
      {rest.length > 0 && (
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {rest.map((photo, index) => <img key={photo} src={photo} alt={`${story.title}, photo ${index + 2}`} loading="lazy" decoding="async" className="aspect-[4/3] w-full rounded-2xl bg-inset object-cover" />)}
        </div>
      )}
      {story.stops.length > 0 && (
        <section aria-labelledby="route-title" className="mt-8">
          <h2 id="route-title" className="text-xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Where we stopped</h2>
          <ol className="mt-3 space-y-2">{story.stops.map((stop, index) => <li key={index} className="flex items-start gap-2 text-sm text-body"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-clay" /> {stop}</li>)}</ol>
        </section>
      )}
      <div className="glass-panel mt-10 p-5 sm:p-6">
        {host && <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-body">This trip was hosted by <strong className="font-semibold text-ink">{host.name}</strong>.</p><Link href={host.href} className={outlineClass}>See {story.host_kind === 'agency' ? 'their tours' : 'this guide'}</Link></div>}
        <ShareButtons url={`${origin}/stories/${story.id}`} title={story.title} />
      </div>
    </article>
  )
}
