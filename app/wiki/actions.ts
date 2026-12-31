'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { slugify } from '@/lib/content/kinds'
import { CONTENT_BUCKET } from '@/lib/content/media'
import { createClient } from '@/lib/supabase/server'
import { MAX_WIKI_LINKS, WIKI_CATEGORIES } from '@/lib/wiki'

export type WikiActionResult = { error?: string; id?: string; slug?: string; status?: string }

const linkSchema = z.object({
  label: z.string().trim().max(120, 'Keep each link label under 120 characters.'),
  url: z.string().trim().url('Enter each link in full, starting with https://').max(1000).regex(/^https:\/\//, 'Links must start with https://'),
  kind: z.enum(['map', 'video', 'link']),
})

const entrySchema = z.object({
  category: z.enum(WIKI_CATEGORIES as [string, ...string[]]),
  audience: z.enum(['general', 'guides']),
  title: z.string().trim().min(3, 'Give the entry a title.').max(120, 'Keep the title under 120 characters.'),
  slug: z.string().trim().toLowerCase().max(80).optional(),
  summary: z.string().trim().max(300, 'Keep the summary under 300 characters.'),
  body: z.string().trim().max(40000, 'Keep the entry under 40,000 characters.'),
  place: z.string().trim().max(120, 'Keep the place under 120 characters.'),
  state: z.string().trim().max(60),
  links: z.array(linkSchema).max(MAX_WIKI_LINKS, `Add up to ${MAX_WIKI_LINKS} links.`),
  status: z.enum(['draft', 'review', 'published', 'archived']),
  reviewNote: z.string().trim().max(500).optional(),
})
export type WikiEntryInput = z.input<typeof entrySchema>

async function signedIn() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login?next=%2Fwiki%2Fwrite')
  return supabase
}

function refresh(slug?: string) {
  revalidatePath('/wiki')
  revalidatePath('/wiki/write')
  if (slug) revalidatePath(`/wiki/${slug}`)
}

/** Creates or saves an entry. Who may publish what is enforced by the database. */
export async function saveWikiEntry(entryId: string | null, input: WikiEntryInput): Promise<WikiActionResult> {
  const parsed = entrySchema.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check the entry.' }
  if (entryId && !z.string().uuid().safeParse(entryId).success) return { error: 'That entry could not be found.' }
  const supabase = await signedIn()
  const data = parsed.data
  const slug = slugify(data.slug || data.title)
  if (slug.length < 3) return { error: 'Use a title with at least 3 letters or numbers.' }
  const { data: role } = await supabase.rpc('wiki_role')
  if (!role) return { error: 'Only verified tour guides and administrators can write wiki entries.' }

  const fields = {
    slug,
    category: data.category as (typeof WIKI_CATEGORIES)[number],
    audience: data.audience,
    title: data.title,
    summary: data.summary,
    body: data.body,
    place: data.place,
    state: data.state,
    links: data.links.map((link) => ({ ...link, label: link.label || '' })),
    status: data.status,
  }

  const result = entryId
    ? await supabase.from('wiki_entries').update({ ...fields, ...(role === 'admin' && data.reviewNote !== undefined ? { review_note: data.reviewNote } : {}) }).eq('id', entryId).select('id, slug, status').maybeSingle()
    : await supabase.from('wiki_entries').insert(fields).select('id, slug, status').single()
  if (result.error) {
    if (/duplicate key|unique/i.test(result.error.message)) return { error: 'Another entry already uses this web address. Change the title or the address.' }
    if (/row-level security/i.test(result.error.message)) return { error: 'You can’t change this entry.' }
    return { error: result.error.message }
  }
  if (!result.data) return { error: 'That entry could not be found.' }
  refresh(result.data.slug)
  return { id: result.data.id, slug: result.data.slug, status: result.data.status }
}

export async function deleteWikiEntry(entryId: string): Promise<WikiActionResult> {
  if (!z.string().uuid().safeParse(entryId).success) return { error: 'That entry could not be found.' }
  const supabase = await signedIn()
  // The photos go first: only someone who may change the entry may remove them.
  const { data: files } = await supabase.storage.from(CONTENT_BUCKET).list(entryId, { limit: 1000 })
  if (files?.length) {
    const { error: removeError } = await supabase.storage.from(CONTENT_BUCKET).remove(files.map((file) => `${entryId}/${file.name}`))
    if (removeError) return { error: removeError.message }
  }
  const { data, error } = await supabase.from('wiki_entries').delete().eq('id', entryId).select('slug')
  if (error) return { error: error.message }
  if (!data?.length) return { error: 'You can’t delete this entry.' }
  refresh(data[0].slug)
  return {}
}
