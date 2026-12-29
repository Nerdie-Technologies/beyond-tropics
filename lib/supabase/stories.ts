import 'server-only'
import { cacheLife, cacheTag } from 'next/cache'
import type { StoryRow } from '@/lib/trip-types'
import { getPublicSupabase } from '@/lib/supabase/public'

/** Expire this tag whenever a story is shared, changed, hidden or deleted. */
export const STORIES_TAG = 'stories'
export const STORIES_PAGE_SIZE = 12

export type Story = StoryRow

async function readStories(args: { p_story_id?: string; p_host_id?: string; p_limit?: number; p_offset?: number }): Promise<Story[]> {
  'use cache'
  cacheTag(STORIES_TAG)
  const supabase = getPublicSupabase()
  const result = supabase ? await supabase.rpc('read_trip_stories', args) : null
  if (!supabase || !result?.data) {
    cacheLife('seconds')
    return []
  }
  cacheLife('minutes')
  return result.data.map((story) => ({ ...story, photos: story.photos.map((path) => supabase.storage.from('trip-stories').getPublicUrl(path).data.publicUrl) }))
}

export const getStory = async (id: string) => (await readStories({ p_story_id: id }))[0] ?? null
export const getHostStories = (hostId: string) => readStories({ p_host_id: hostId, p_limit: 6 })
export async function getStoryFeed(page: number) {
  const rows = await readStories({ p_limit: STORIES_PAGE_SIZE + 1, p_offset: (page - 1) * STORIES_PAGE_SIZE })
  return { stories: rows.slice(0, STORIES_PAGE_SIZE), hasMore: rows.length > STORIES_PAGE_SIZE }
}
