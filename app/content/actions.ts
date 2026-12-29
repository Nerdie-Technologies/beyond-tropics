'use server'

import { revalidatePath, updateTag } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { CONTENT_KINDS, SLUG_PATTERN, type ContentStatus } from '@/lib/content/kinds'
import { CONTENT_BUCKET, MEDIA_PATH } from '@/lib/content/media'
import { CONTENT_TAG } from '@/lib/supabase/content'
import { createClient } from '@/lib/supabase/server'

export type ActionResult = { error?: string }

const uuid = z.string().uuid()
const NOT_FOUND = 'That post could not be found. Refresh the page and try again.'

// Who may do what is decided by the database (content_role and its policies).
async function signedIn() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login?next=%2Fcontent')
  return supabase
}

function refresh(postId?: string) {
  updateTag(CONTENT_TAG)
  revalidatePath('/content')
  if (postId) revalidatePath(`/content/${postId}`)
}

/** Starts a draft and opens it in the editor. */
export async function createPost(formData: FormData) {
  const kind = z.enum(CONTENT_KINDS).catch('article').parse(formData.get('kind'))
  const supabase = await signedIn()
  const { data, error } = await supabase.rpc('create_content_post', { p_kind: kind })
  if (error || !data) redirect('/content?error=create')
  revalidatePath('/content')
  redirect(`/content/${data}`)
}

const optionalUrl = z.union([z.literal(''), z.string().trim().url('Enter the full website address, starting with https://').max(300).regex(/^https:\/\//, 'Use an address starting with https://')])

const postSchema = z.object({
  kind: z.enum(CONTENT_KINDS),
  slug: z.string().trim().toLowerCase().min(3, 'The web address needs at least 3 characters.').max(80, 'Keep the web address under 80 characters.').regex(SLUG_PATTERN, 'Use lowercase letters, numbers and dashes in the web address.'),
  title: z.string().trim().min(3, 'Give the post a title.').max(120, 'Keep the title under 120 characters.'),
  excerpt: z.string().trim().max(300, 'Keep the summary under 300 characters.'),
  body: z.string().trim().max(40000, 'Keep the post under 40,000 characters.'),
  coverPath: z.union([z.literal(''), z.string().regex(MEDIA_PATH, 'That cover picture does not belong to this post.')]),
  coverAlt: z.string().trim().max(200, 'Keep the picture description under 200 characters.'),
  location: z.string().trim().max(80, 'Keep the place under 80 characters.'),
  tags: z.array(z.string().trim().min(1).max(40, 'Keep each tag under 40 characters.')).max(10, 'Use up to 10 tags.'),
  byline: z.string().trim().min(2, 'Enter the name to show as the writer.').max(60, 'Keep the name under 60 characters.'),
  businessName: z.string().trim().max(120, 'Keep the business name under 120 characters.'),
  businessAddress: z.string().trim().max(200, 'Keep the address under 200 characters.'),
  businessUrl: optionalUrl,
  rating: z.number().int().min(1).max(5).nullable(),
})
export type PostInput = z.input<typeof postSchema>

export async function savePost(postId: string, input: PostInput): Promise<ActionResult> {
  if (!uuid.safeParse(postId).success) return { error: NOT_FOUND }
  const parsed = postSchema.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check the post.' }
  const post = parsed.data
  if (post.coverPath && !post.coverPath.startsWith(`${postId}/`)) return { error: 'That cover picture does not belong to this post.' }
  const supabase = await signedIn()
  const { error } = await supabase.rpc('save_content_post', {
    p_post_id: postId, p_kind: post.kind, p_slug: post.slug, p_title: post.title, p_excerpt: post.excerpt, p_body: post.body,
    p_cover_path: post.coverPath || null, p_cover_alt: post.coverAlt, p_location: post.location, p_tags: post.tags, p_byline: post.byline,
    // Set once the business directory exists.
    p_business_id: null,
    p_business_name: post.businessName, p_business_address: post.businessAddress, p_business_url: post.businessUrl, p_rating: post.rating,
  })
  if (error) return { error: error.code === '23505' ? 'Another post already uses that web address.' : error.message }
  refresh(postId)
  return {}
}

const statusSchema = z.object({
  status: z.enum(['draft', 'review', 'published', 'archived']) satisfies z.ZodType<ContentStatus>,
  // A date and time from <input type="datetime-local">, read as Malaysian time.
  publishAt: z.union([z.literal(''), z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, 'Choose a date and time.')]),
  note: z.string().trim().max(500, 'Keep the note under 500 characters.'),
})

export async function setPostStatus(postId: string, input: z.input<typeof statusSchema>): Promise<ActionResult> {
  if (!uuid.safeParse(postId).success) return { error: NOT_FOUND }
  const parsed = statusSchema.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check the date.' }
  const { status, publishAt, note } = parsed.data
  const supabase = await signedIn()
  const { error } = await supabase.rpc('set_content_post_status', {
    p_post_id: postId, p_status: status, p_publish_at: status === 'published' && publishAt ? `${publishAt}:00+08:00` : null, p_note: note,
  })
  if (error) return { error: error.message }
  refresh(postId)
  return {}
}

export async function setPostFeatured(postId: string, featured: boolean): Promise<ActionResult> {
  if (!uuid.safeParse(postId).success) return { error: NOT_FOUND }
  const supabase = await signedIn()
  const { error } = await supabase.rpc('set_content_post_featured', { p_post_id: postId, p_featured: featured === true })
  if (error) return { error: error.message }
  refresh(postId)
  return {}
}

export async function deletePost(postId: string): Promise<ActionResult> {
  if (!uuid.safeParse(postId).success) return { error: NOT_FOUND }
  const supabase = await signedIn()
  // The pictures go first: only someone who may change the post may remove them.
  const { data: files } = await supabase.storage.from(CONTENT_BUCKET).list(postId, { limit: 1000 })
  if (files?.length) {
    const { error } = await supabase.storage.from(CONTENT_BUCKET).remove(files.map((file) => `${postId}/${file.name}`))
    if (error) return { error: error.message }
  }
  const { data, error } = await supabase.from('content_posts').delete().eq('id', postId).select('id')
  if (error) return { error: error.message }
  if (!data?.length) return { error: 'Only an editor can delete a post once it has been sent for review.' }
  refresh()
  return {}
}

/** Lets an account write posts; with `canPublish`, publish them too. */
export async function addContributor(formData: FormData): Promise<ActionResult> {
  const email = z.string().trim().email('Enter the email address they signed up with.').safeParse(formData.get('email'))
  if (!email.success) return { error: email.error.issues[0]?.message }
  const supabase = await signedIn()
  const { error } = await supabase.rpc('add_content_contributor', { p_email: email.data, p_can_publish: formData.get('canPublish') === 'on' })
  if (error) return { error: error.message }
  revalidatePath('/content/contributors')
  return {}
}

export async function setContributorPublish(userId: string, canPublish: boolean): Promise<ActionResult> {
  if (!uuid.safeParse(userId).success) return { error: 'That account could not be found.' }
  const supabase = await signedIn()
  const { error } = await supabase.from('content_contributors').update({ can_publish: canPublish === true }).eq('user_id', userId)
  if (error) return { error: error.message }
  revalidatePath('/content/contributors')
  return {}
}

export async function removeContributor(userId: string): Promise<ActionResult> {
  if (!uuid.safeParse(userId).success) return { error: 'That account could not be found.' }
  const supabase = await signedIn()
  const { error } = await supabase.from('content_contributors').delete().eq('user_id', userId)
  if (error) return { error: error.message }
  revalidatePath('/content/contributors')
  return {}
}
