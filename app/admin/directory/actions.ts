'use server'

import { revalidatePath, updateTag } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { BUSINESS_PHOTOS_BUCKET, MALAYSIA_LOCATIONS, MAX_BUSINESS_PHOTOS } from '@/lib/directory'
import { DIRECTORY_TAG } from '@/lib/supabase/directory'
import { createClient } from '@/lib/supabase/server'

type Result = { error?: string; id?: string }

async function requireAdmin() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle()
  if (profile?.role !== 'admin') redirect('/onboarding')
  return supabase
}

function refresh() {
  updateTag(DIRECTORY_TAG)
  revalidatePath('/admin/directory', 'layout')
}

const uuid = z.string().uuid()
const slug = z.string().trim().toLowerCase().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use lower-case letters, numbers and single hyphens for the web address.')
const text = (max: number) => z.string().trim().max(max)
const optionalDate = z.union([z.literal('').transform(() => null), z.string().date()]).nullable()
const photoPath = (folder: string) => z.string().regex(new RegExp(`^${folder}/[0-9a-f-]{36}\\.jpg$`), 'Unexpected photo.')

function firstProblem(error: z.ZodError) {
  return error.issues[0]?.message ?? 'Check the form and try again.'
}

function friendly(error: { code?: string; message: string }, duplicate: string) {
  return error.code === '23505' ? duplicate : error.message
}

// Businesses -----------------------------------------------------------------------------

const businessSchema = z.object({
  name: z.string().trim().min(2, 'Give the business a name.').max(100),
  slug: slug.max(80),
  category_id: z.union([z.literal('').transform(() => null), uuid]).nullable(),
  tagline: text(140),
  description: text(4000),
  location: z.string().refine((value) => MALAYSIA_LOCATIONS.includes(value), 'Choose a state.'),
  area: text(80),
  address: text(300),
  phone: text(40),
  whatsapp: text(40),
  email: z.union([z.literal(''), z.string().trim().email('Check the email address.').max(120)]),
  website: z.union([z.literal(''), z.string().trim().url('Write the website as a full address, such as https://example.com.').max(300).refine((value) => /^https?:\/\//i.test(value), 'The website must start with http:// or https://.')]),
  instagram: text(60),
  opening_hours: text(300),
  price_level: z.number().int().min(1).max(4).nullable(),
  muslim_friendly: z.boolean(),
  logo_path: photoPath('businesses').nullable(),
  cover_path: photoPath('businesses').nullable(),
  photos: z.array(photoPath('businesses')).max(MAX_BUSINESS_PHOTOS),
  is_published: z.boolean(),
})

export type BusinessInput = z.input<typeof businessSchema>

/** Adds a business when id is null, otherwise changes it. */
export async function saveBusiness(id: string | null, input: BusinessInput): Promise<Result> {
  const supabase = await requireAdmin()
  if (id !== null && !uuid.safeParse(id).success) return { error: 'Invalid business.' }
  const parsed = businessSchema.safeParse(input)
  if (!parsed.success) return { error: firstProblem(parsed.error) }
  const values = parsed.data
  const query = id
    ? supabase.from('businesses').update(values).eq('id', id).select('id').single()
    : supabase.from('businesses').insert(values).select('id').single()
  const { data, error } = await query
  if (error) return { error: friendly(error, 'Another business already uses this web address. Change it and save again.') }
  refresh()
  return { id: data.id }
}

export async function setBusinessPublished(id: string, published: boolean) {
  const supabase = await requireAdmin()
  if (!uuid.safeParse(id).success) throw new Error('Invalid business.')
  const { error } = await supabase.from('businesses').update({ is_published: published === true }).eq('id', id)
  if (error) throw new Error(error.message)
  refresh()
}

/** Deletes a business, its featured spot, adverts that point to it, and its photos. */
export async function deleteBusiness(id: string): Promise<Result> {
  const supabase = await requireAdmin()
  if (!uuid.safeParse(id).success) return { error: 'Invalid business.' }
  const { data: business } = await supabase.from('businesses').select('logo_path, cover_path, photos').eq('id', id).maybeSingle()
  const { data: ads } = await supabase.from('directory_ads').select('image_path').eq('business_id', id)
  const { error } = await supabase.from('businesses').delete().eq('id', id)
  if (error) return { error: error.message }
  const paths = [business?.logo_path, business?.cover_path, ...(business?.photos ?? []), ...(ads ?? []).map((ad) => ad.image_path)].filter((path): path is string => Boolean(path))
  if (paths.length) await supabase.storage.from(BUSINESS_PHOTOS_BUCKET).remove(paths)
  refresh()
  return {}
}

// Featured -------------------------------------------------------------------------------

const featureSchema = z.object({
  starts_on: z.string().date('Choose the first day.'),
  ends_on: optionalDate,
  position: z.coerce.number().int().min(0).max(999),
  note: text(300),
}).refine((value) => !value.ends_on || value.ends_on >= value.starts_on, 'The last day cannot be before the first day.')

/** Features a business for a period, or changes the period of one already featured. */
export async function saveFeaturedBusiness(businessId: string, formData: FormData): Promise<Result> {
  const supabase = await requireAdmin()
  if (!uuid.safeParse(businessId).success) return { error: 'Invalid business.' }
  const parsed = featureSchema.safeParse({
    starts_on: formData.get('starts_on') ?? '',
    ends_on: formData.get('ends_on') ?? '',
    position: formData.get('position') || 0,
    note: formData.get('note') ?? '',
  })
  if (!parsed.success) return { error: firstProblem(parsed.error) }
  // Not an upsert: the business a spot belongs to never changes, so it has no update grant.
  const table = supabase.from('featured_businesses')
  const { data: existing } = await table.select('business_id').eq('business_id', businessId).maybeSingle()
  const { error } = existing
    ? await supabase.from('featured_businesses').update(parsed.data).eq('business_id', businessId)
    : await supabase.from('featured_businesses').insert({ business_id: businessId, ...parsed.data })
  if (error) return { error: error.message }
  refresh()
  return {}
}

export async function removeFeaturedBusiness(businessId: string) {
  const supabase = await requireAdmin()
  if (!uuid.safeParse(businessId).success) throw new Error('Invalid business.')
  const { error } = await supabase.from('featured_businesses').delete().eq('business_id', businessId)
  if (error) throw new Error(error.message)
  refresh()
}

// Adverts --------------------------------------------------------------------------------

const adSchema = z.object({
  placement: z.enum(['directory_banner', 'directory_feed', 'business_page']),
  title: z.string().trim().min(2, 'Give the advert a title.').max(80),
  body: text(200),
  cta_label: z.string().trim().min(2, 'Write the button text.').max(30),
  business_id: z.union([z.literal('').transform(() => null), uuid]).nullable(),
  link_url: z.union([z.literal(''), z.string().trim().url('Write the link as a full address.').max(500).refine((value) => value.startsWith('https://'), 'Outside links must start with https://.')]),
  image_path: photoPath('ads').nullable(),
  starts_on: z.string().date('Choose the first day.'),
  ends_on: optionalDate,
  is_active: z.boolean(),
  position: z.number().int().min(0).max(999),
  advertiser: text(120),
  note: text(300),
})
  .refine((value) => value.business_id || value.link_url, 'Choose a business or add a link.')
  .refine((value) => !value.ends_on || value.ends_on >= value.starts_on, 'The last day cannot be before the first day.')

export type AdInput = z.input<typeof adSchema>

export async function saveAd(id: string | null, input: AdInput): Promise<Result> {
  const supabase = await requireAdmin()
  if (id !== null && !uuid.safeParse(id).success) return { error: 'Invalid advert.' }
  const parsed = adSchema.safeParse(input)
  if (!parsed.success) return { error: firstProblem(parsed.error) }
  // A business advert links to the business, so an outside link is not kept.
  const values = { ...parsed.data, link_url: parsed.data.business_id ? '' : parsed.data.link_url }
  const query = id
    ? supabase.from('directory_ads').update(values).eq('id', id).select('id').single()
    : supabase.from('directory_ads').insert(values).select('id').single()
  const { data, error } = await query
  if (error) return { error: error.message }
  refresh()
  return { id: data.id }
}

export async function setAdActive(id: string, active: boolean) {
  const supabase = await requireAdmin()
  if (!uuid.safeParse(id).success) throw new Error('Invalid advert.')
  const { error } = await supabase.from('directory_ads').update({ is_active: active === true }).eq('id', id)
  if (error) throw new Error(error.message)
  refresh()
}

export async function deleteAd(id: string): Promise<Result> {
  const supabase = await requireAdmin()
  if (!uuid.safeParse(id).success) return { error: 'Invalid advert.' }
  const { data: ad } = await supabase.from('directory_ads').select('image_path').eq('id', id).maybeSingle()
  const { error } = await supabase.from('directory_ads').delete().eq('id', id)
  if (error) return { error: error.message }
  if (ad?.image_path) await supabase.storage.from(BUSINESS_PHOTOS_BUCKET).remove([ad.image_path])
  refresh()
  return {}
}

// Categories -----------------------------------------------------------------------------

const categorySchema = z.object({
  name: z.string().trim().min(2, 'Give the category a name.').max(60),
  slug: slug.max(60),
  position: z.coerce.number().int().min(0).max(9999),
})

export async function saveCategory(id: string | null, formData: FormData) {
  const supabase = await requireAdmin()
  if (id !== null && !uuid.safeParse(id).success) throw new Error('Invalid category.')
  const parsed = categorySchema.safeParse({ name: formData.get('name') ?? '', slug: formData.get('slug') ?? '', position: formData.get('position') || 0 })
  if (!parsed.success) throw new Error(firstProblem(parsed.error))
  const { error } = id
    ? await supabase.from('business_categories').update(parsed.data).eq('id', id)
    : await supabase.from('business_categories').insert(parsed.data)
  if (error) throw new Error(friendly(error, 'Another category already uses this web address.'))
  refresh()
}

/** Businesses in a deleted category stay listed, without a category. */
export async function deleteCategory(id: string) {
  const supabase = await requireAdmin()
  if (!uuid.safeParse(id).success) throw new Error('Invalid category.')
  const { error } = await supabase.from('business_categories').delete().eq('id', id)
  if (error) throw new Error(error.message)
  refresh()
}
