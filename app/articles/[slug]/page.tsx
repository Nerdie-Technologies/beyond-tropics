import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { ArrowLeft, ExternalLink, MapPin } from 'lucide-react'
import { PostCard, Stars } from '@/components/post-card'
import { ShareButtons } from '@/components/share-buttons'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'
import { formatPostDate, KIND_INFO, SLUG_PATTERN, type PublicPost } from '@/lib/content/kinds'
import { Markdown, plainText, readingMinutes } from '@/lib/content/markdown'
import { contentMediaUrl } from '@/lib/content/media'
import { getPost, getRelatedPosts } from '@/lib/supabase/content'
import { getSiteOrigin } from '@/lib/site-origin'

type Props = { params: Promise<{ slug: string }> }

const findPost = async (slug: string) => (SLUG_PATTERN.test(slug) && slug.length <= 80 ? getPost(slug) : null)
const summary = (post: PublicPost) => post.excerpt || plainText(post.body).slice(0, 160)

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const post = await findPost(slug)
  if (!post) return { title: 'Article · Beyond Tropics', robots: { index: false } }
  const description = summary(post)
  const images = post.cover_path ? [{ url: contentMediaUrl(post.cover_path), alt: post.cover_alt }] : undefined
  return {
    title: `${post.title} · Beyond Tropics`,
    description,
    alternates: { canonical: `/articles/${post.slug}` },
    openGraph: { title: post.title, description, type: 'article', publishedTime: post.published_at, modifiedTime: post.updated_at, tags: post.tags, images },
    twitter: { card: post.cover_path ? 'summary_large_image' : 'summary' },
  }
}

export default function ArticlePage({ params }: Props) {
  return (
    <div className="min-h-screen bg-canvas text-body">
      <SiteHeader />
      <main className="mx-auto min-h-[60vh] max-w-3xl px-4 py-10 sm:px-6">
        <Suspense fallback={<div className="skeleton h-[32rem]" />}><ArticleContent params={params} /></Suspense>
      </main>
      <SiteFooter />
    </div>
  )
}

/** Tells search engines what the page is: an article, or a review of a business. */
function structuredData(post: PublicPost, url: string) {
  const base = {
    '@context': 'https://schema.org',
    headline: post.title,
    description: summary(post),
    datePublished: post.published_at,
    dateModified: post.updated_at,
    author: { '@type': 'Person', name: post.byline },
    publisher: { '@type': 'Organization', name: 'Beyond Tropics' },
    image: post.cover_path ? [contentMediaUrl(post.cover_path)] : undefined,
    mainEntityOfPage: url,
  }
  if (post.kind === 'business_review' && post.business_name && post.rating) {
    return {
      ...base,
      '@type': 'Review',
      name: post.title,
      reviewRating: { '@type': 'Rating', ratingValue: post.rating, bestRating: 5, worstRating: 1 },
      itemReviewed: { '@type': 'LocalBusiness', name: post.business_name, address: post.business_address || undefined, url: post.business_url || undefined },
    }
  }
  return { ...base, '@type': post.kind === 'update' ? 'NewsArticle' : 'Article' }
}

async function ArticleContent({ params }: Props) {
  const { slug } = await params
  const [post, origin] = await Promise.all([findPost(slug), getSiteOrigin()])
  if (!post) notFound()
  const related = await getRelatedPosts(post)
  const url = `${origin}/articles/${post.slug}`
  const info = KIND_INFO[post.kind]
  const review = post.kind === 'business_review' && post.business_name

  return (
    <>
      {/* JSON is escaped so nothing a writer types can close the script. */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData(post, url)).replace(/</g, '\\u003c') }} />
      <Link href={`/articles?type=${info.param}`} className="inline-flex items-center gap-2 text-sm text-quiet hover:text-ink"><ArrowLeft className="h-4 w-4" /> {info.plural}</Link>
      <article className="mt-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-clay">{info.label}</p>
        <h1 className="mt-2 text-3xl font-semibold leading-tight text-ink sm:text-4xl" style={{ fontFamily: 'var(--font-fraunces)' }}>{post.title}</h1>
        <p className="mt-3 text-sm text-quiet">By {post.byline} · {formatPostDate(post.published_at)} · {readingMinutes(post.body)} min read</p>
        {post.location && <p className="mt-1 flex items-center gap-1.5 text-sm text-quiet"><MapPin className="h-4 w-4 text-clay" /> {post.location}</p>}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {post.cover_path && <img src={contentMediaUrl(post.cover_path)} alt={post.cover_alt} className="mt-6 max-h-[70vh] w-full rounded-3xl bg-inset object-cover" />}
        {post.excerpt && <p className="mt-6 text-lg leading-8 text-soft">{post.excerpt}</p>}

        {review && (
          <aside aria-label="The business" className="glass-panel mt-6 flex flex-wrap items-center justify-between gap-4 p-5">
            <div>
              <p className="font-semibold text-ink">{post.business_name}</p>
              {post.business_address && <p className="mt-1 text-sm text-quiet">{post.business_address}</p>}
              {post.rating && <Stars rating={post.rating} className="mt-2" />}
            </div>
            {post.business_url && <a href={post.business_url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1.5 text-sm font-medium text-leaf hover:underline">Visit their page <ExternalLink className="h-4 w-4" /></a>}
          </aside>
        )}

        <Markdown text={post.body} className="mt-6" />

        {post.tags.length > 0 && (
          <ul aria-label="Tags" className="mt-8 flex flex-wrap gap-2">
            {post.tags.map((tag) => <li key={tag}><Link href={`/articles?tag=${encodeURIComponent(tag)}`} className="rounded-full border border-line px-3 py-1 text-xs text-soft hover:border-leaf hover:text-leaf">#{tag}</Link></li>)}
          </ul>
        )}
        <div className="glass-panel mt-10 p-5 sm:p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-body">Planning a trip{post.location ? ` to ${post.location}` : ''}? Book a verified local guide.</p>
            <Link href="/packages" className="text-sm font-medium text-leaf hover:underline">Explore tours</Link>
          </div>
          <ShareButtons url={url} title={post.title} />
        </div>
      </article>

      {related.length > 0 && (
        <section aria-labelledby="related-title" className="mt-12 border-t border-line pt-8">
          <h2 id="related-title" className="text-2xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>More {info.plural.toLowerCase()}</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{related.map((item) => <PostCard key={item.id} post={item} />)}</div>
        </section>
      )}
    </>
  )
}
