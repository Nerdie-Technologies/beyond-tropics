import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { ArrowLeft, ExternalLink, Lock, Map as MapIcon, MapPin, PenLine, PlayCircle } from 'lucide-react'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'
import { SLUG_PATTERN } from '@/lib/content/kinds'
import { Markdown, plainText } from '@/lib/content/markdown'
import { getSupabase, getViewer } from '@/lib/supabase/session'
import { CATEGORY_INFO, parseWikiLinks, videoEmbedUrl, WIKI_PUBLIC_COLUMNS, WIKI_STATUS_LABELS, type WikiEntry } from '@/lib/wiki'

type Props = { params: Promise<{ slug: string }> }

async function findEntry(slug: string) {
  if (!SLUG_PATTERN.test(slug) || slug.length > 80) return null
  const supabase = await getSupabase()
  // Row-level security decides what this visitor may read: published general
  // entries for everyone, guide entries for tour guides, drafts for their writer.
  const { data } = await supabase.from('wiki_entries').select(`${WIKI_PUBLIC_COLUMNS}, status, author_id`).eq('slug', slug).maybeSingle()
  return data as unknown as (WikiEntry & { status: string; author_id: string | null }) | null
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const entry = await findEntry(slug)
  if (!entry) return { title: 'Travel wiki · Beyond Tropics', robots: { index: false } }
  const open = entry.status === 'published' && entry.audience === 'general'
  return {
    title: `${entry.title} · Travel wiki · Beyond Tropics`,
    description: entry.summary || plainText(entry.body).slice(0, 160),
    alternates: { canonical: `/wiki/${entry.slug}` },
    robots: open ? undefined : { index: false },
  }
}

export default function WikiEntryPage({ params }: Props) {
  return (
    <div className="min-h-screen bg-canvas text-body">
      <SiteHeader />
      <main className="mx-auto min-h-[60vh] max-w-3xl px-4 py-10 sm:px-6">
        <Suspense fallback={<div className="skeleton h-[32rem]" />}><EntryContent params={params} /></Suspense>
      </main>
      <SiteFooter />
    </div>
  )
}

const dateFormat = new Intl.DateTimeFormat('en-MY', { dateStyle: 'medium' })

async function EntryContent({ params }: Props) {
  const { slug } = await params
  const [entry, viewer] = await Promise.all([findEntry(slug), getViewer()])
  if (!entry) notFound()
  const supabase = await getSupabase()
  const { data: role } = viewer ? await supabase.rpc('wiki_role') : { data: null }
  const canEdit = role === 'admin' || (role === 'guide' && entry.author_id === viewer?.id)
  const links = parseWikiLinks(entry.links)
  const videos = links.flatMap((link) => (link.kind === 'video' ? [{ ...link, embed: videoEmbedUrl(link.url) }] : []))

  return (
    <article>
      <Link href="/wiki" className="inline-flex items-center gap-1 text-sm font-medium text-leaf hover:underline"><ArrowLeft className="h-4 w-4" /> Travel wiki</Link>
      <p className="type-eyebrow mt-6 text-clay">{CATEGORY_INFO[entry.category].label}{entry.audience === 'guides' && <span className="ml-2 inline-flex items-center gap-1 normal-case tracking-normal text-quiet"><Lock className="h-3 w-3" /> For tour guides</span>}</p>
      <h1 className="mt-1 text-3xl font-semibold leading-tight text-ink sm:text-4xl" style={{ fontFamily: 'var(--font-fraunces)' }}>{entry.title}</h1>
      {(entry.place || entry.state) && <p className="mt-2 flex items-center gap-1 text-sm text-quiet"><MapPin className="h-4 w-4" /> {[entry.place, entry.state].filter(Boolean).join(', ')}</p>}
      <p className="mt-2 text-sm text-quiet">By {entry.byline || 'a Beyond Tropics guide'}{entry.published_at ? ` · ${dateFormat.format(new Date(entry.published_at))}` : ''}</p>
      {entry.status !== 'published' && <p className="mt-4 rounded-2xl border border-line bg-inset px-4 py-2 text-sm text-soft">{WIKI_STATUS_LABELS[entry.status as keyof typeof WIKI_STATUS_LABELS] ?? entry.status}. Only you{role === 'admin' ? ' and other administrators' : ' and administrators'} can see this entry.</p>}
      {canEdit && <Link href={`/wiki/write/${entry.id}`} className="press mt-4 inline-flex h-10 items-center gap-2 rounded-full border border-line px-4 text-sm font-medium text-ink hover:bg-inset"><PenLine className="h-4 w-4" /> Edit entry</Link>}

      {entry.summary && <p className="mt-6 text-lg leading-8 text-soft">{entry.summary}</p>}
      {entry.body && <Markdown text={entry.body} className="mt-6" />}

      {videos.some((video) => video.embed) && <section aria-labelledby="videos" className="mt-10">
        <h2 id="videos" className="text-xl font-semibold text-ink">Videos</h2>
        <div className="mt-4 space-y-6">
          {videos.filter((video) => video.embed).map((video) => <figure key={video.url}>
            <iframe src={video.embed!} title={video.label || 'Video'} loading="lazy" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" referrerPolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-same-origin allow-presentation allow-popups" className="aspect-video w-full rounded-2xl bg-inset" />
            {video.label && <figcaption className="mt-2 text-sm text-quiet">{video.label}</figcaption>}
          </figure>)}
        </div>
      </section>}

      {links.length > 0 && <section aria-labelledby="links" className="mt-10">
        <h2 id="links" className="text-xl font-semibold text-ink">{entry.category === 'directions' ? 'Maps and directions' : 'Links'}</h2>
        <ul className="mt-4 space-y-2">
          {links.map((link) => {
            const Icon = link.kind === 'map' ? MapIcon : link.kind === 'video' ? PlayCircle : ExternalLink
            let host = ''
            try { host = new URL(link.url).hostname.replace(/^www\./, '') } catch { host = '' }
            return <li key={link.url}><a href={link.url} target="_blank" rel="noopener noreferrer nofollow" className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 hover:border-leaf">
              <Icon className="h-5 w-5 shrink-0 text-leaf" />
              <span className="min-w-0"><span className="block truncate text-sm font-medium text-ink">{link.label || host}</span><span className="block truncate text-xs text-quiet">{host}</span></span>
            </a></li>
          })}
        </ul>
      </section>}

      <p className="mt-10 text-xs text-faint">Last updated {dateFormat.format(new Date(entry.updated_at))}.</p>
    </article>
  )
}
