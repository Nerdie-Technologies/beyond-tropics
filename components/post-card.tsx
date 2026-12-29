import Link from 'next/link'
import { Newspaper, Star } from 'lucide-react'
import { formatPostDate, KIND_INFO, type PublicPost } from '@/lib/content/kinds'
import { contentMediaUrl } from '@/lib/content/media'

/** A post in a list. `large` for the featured row. */
export function PostCard({ post, large }: { post: PublicPost; large?: boolean }) {
  return (
    <article className="glass-card lift relative overflow-hidden">
      <div className={`m-1.5 overflow-hidden rounded-[1.4rem] bg-leaf-fill ${large ? 'aspect-[16/10]' : 'aspect-[4/3]'}`}>
        {post.cover_path
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={contentMediaUrl(post.cover_path)} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
          : <span className="grid h-full place-items-center text-white/80"><Newspaper className="h-8 w-8" /></span>}
      </div>
      <div className="p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-clay">{KIND_INFO[post.kind].label}</p>
        <h3 className={`mt-1 font-semibold leading-tight text-ink ${large ? 'text-xl' : 'text-lg'}`} style={{ fontFamily: 'var(--font-fraunces)' }}>
          <Link href={`/articles/${post.slug}`} className="after:absolute after:inset-0">{post.title}</Link>
        </h3>
        {post.kind === 'business_review' && post.rating && <Stars rating={post.rating} className="mt-1.5" />}
        {post.excerpt && <p className="mt-2 line-clamp-2 text-sm text-soft">{post.excerpt}</p>}
        <p className="mt-3 text-xs text-quiet">{[post.location, formatPostDate(post.published_at)].filter(Boolean).join(' · ')}</p>
      </div>
    </article>
  )
}

export function Stars({ rating, className = '' }: { rating: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-0.5 text-amber ${className}`} role="img" aria-label={`${rating} out of 5`}>
      {[1, 2, 3, 4, 5].map((star) => <Star key={star} aria-hidden="true" className={`h-4 w-4 ${star <= rating ? 'fill-current' : 'opacity-35'}`} />)}
    </span>
  )
}
