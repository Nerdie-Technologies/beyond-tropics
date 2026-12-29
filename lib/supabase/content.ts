import 'server-only'
import { cacheLife, cacheTag } from 'next/cache'
import { PUBLIC_POST_COLUMNS, type ContentKind, type PublicPost } from '@/lib/content/kinds'
import { getPublicSupabase } from '@/lib/supabase/public'

/** Expire this tag whenever a post is saved, published, unpublished or deleted. */
export const CONTENT_TAG = 'content'
export const CONTENT_PAGE_SIZE = 12

// Posts published with a future date appear once the cache expires after it.
async function readPosts(args: { kind?: ContentKind | null; tag?: string | null; slug?: string; featured?: boolean; exclude?: string; limit: number; offset?: number }): Promise<PublicPost[]> {
  'use cache'
  cacheTag(CONTENT_TAG)
  const supabase = getPublicSupabase()
  if (!supabase) {
    cacheLife('seconds')
    return []
  }
  let request = supabase.from('content_posts').select(PUBLIC_POST_COLUMNS)
  if (args.slug) request = request.eq('slug', args.slug)
  if (args.kind) request = request.eq('kind', args.kind)
  if (args.tag) request = request.contains('tags', [args.tag])
  if (args.featured) request = request.eq('is_featured', true)
  if (args.exclude) request = request.neq('id', args.exclude)
  const offset = Math.max(0, args.offset ?? 0)
  const { data, error } = await request.order('published_at', { ascending: false }).range(offset, offset + args.limit - 1)
  if (error || !data) {
    cacheLife('seconds')
    return []
  }
  cacheLife('minutes')
  return data as unknown as PublicPost[]
}

export const getPost = async (slug: string) => (await readPosts({ slug, limit: 1 }))[0] ?? null
export const getFeaturedPosts = (limit = 3) => readPosts({ featured: true, limit })
export const getRelatedPosts = (post: PublicPost) => readPosts({ kind: post.kind, exclude: post.id, limit: 3 })
export const getLatestPosts = (limit = 3) => readPosts({ limit })

export async function getPostFeed(page: number, kind: ContentKind | null, tag: string | null) {
  const rows = await readPosts({ kind, tag, limit: CONTENT_PAGE_SIZE + 1, offset: (page - 1) * CONTENT_PAGE_SIZE })
  return { posts: rows.slice(0, CONTENT_PAGE_SIZE), hasMore: rows.length > CONTENT_PAGE_SIZE }
}
