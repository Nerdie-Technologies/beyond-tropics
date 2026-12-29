import Link from 'next/link'
import { Camera } from 'lucide-react'
import type { Story } from '@/lib/supabase/stories'
import { formatDate } from '@/lib/trip-types'

export function StoryCard({ story }: { story: Story }) {
  return (
    <article className="glass-card lift relative overflow-hidden">
      <div className="m-2 aspect-[4/3] overflow-hidden rounded-[1rem] bg-leaf-fill">
        {story.photos[0]
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={story.photos[0]} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
          : <span className="grid h-full place-items-center text-white/80"><Camera className="h-8 w-8" /></span>}
      </div>
      <div className="p-4">
        <h3 className="type-h3 text-ink"><Link href={`/stories/${story.id}`} className="after:absolute after:inset-0">{story.title}</Link></h3>
        <p className="mt-1 text-sm text-quiet">{[story.location, formatDate(story.trip_date)].filter(Boolean).join(' · ')}</p>
        {story.body && <p className="mt-2 line-clamp-2 text-sm text-soft">{story.body}</p>}
        <p className="mt-4 text-xs text-quiet">By {story.author_name}{story.host_name && ` with ${story.host_name}`}</p>
      </div>
    </article>
  )
}

/** Public stories on a guide's or agency's page. Nothing at all when there are none. */
export function HostStories({ stories }: { stories: Story[] }) {
  if (!stories.length) return null
  return (
    <section aria-labelledby="host-stories-title" className="mt-12 border-t border-line pt-8">
      <h2 id="host-stories-title" className="type-h2 text-ink">Trip stories</h2>
      <div className="card-grid mt-4">{stories.map((story) => <StoryCard key={story.id} story={story} />)}</div>
    </section>
  )
}
