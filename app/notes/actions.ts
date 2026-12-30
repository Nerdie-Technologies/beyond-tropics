'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { fetchLinkPreview } from '@/lib/link-preview'
import { NOTE_FILE_PATH, NOTE_FILE_TYPES, NOTES_BUCKET } from '@/lib/notes'
import { createClient } from '@/lib/supabase/server'

export type NoteActionResult = { error?: string; success?: string; id?: string }

const uuid = z.string().uuid()

async function signedIn() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login?next=%2Fnotes')
  return { supabase, userId: user.id }
}

function refresh(noteId?: string) {
  revalidatePath('/notes')
  if (noteId) revalidatePath(`/notes/${noteId}`)
}

const noteSchema = z.object({
  kind: z.enum(['note', 'link']),
  title: z.string().trim().max(120, 'Keep the title under 120 characters.'),
  body: z.string().max(20000, 'Keep the note under 20,000 characters.'),
  url: z.union([z.literal(''), z.string().trim().url('Enter the full link, starting with https://').max(2000).regex(/^https?:\/\//, 'Enter a web link starting with https://')]),
  tags: z.array(z.string().trim().min(1).max(40)).max(10, 'Use up to 10 tags.'),
})
export type NoteInput = z.input<typeof noteSchema>

async function preview(url: string) {
  try {
    return await fetchLinkPreview(url)
  } catch {
    return null
  }
}

/** Saves a new note or link. For links, the page's title, description and picture are read once. */
export async function saveNote(noteId: string | null, input: NoteInput, refreshPreview = false): Promise<NoteActionResult> {
  const parsed = noteSchema.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check the note.' }
  if (noteId && !uuid.safeParse(noteId).success) return { error: 'That note could not be found.' }
  const { supabase } = await signedIn()
  const data = parsed.data
  if (data.kind === 'link' && !data.url) return { error: 'Paste the link to save.' }

  let previewFields = {}
  if (data.url && (!noteId || refreshPreview)) {
    const found = await preview(data.url)
    previewFields = { preview_title: found?.title ?? '', preview_description: found?.description ?? '', preview_image: found?.image ?? null, preview_site: found?.site ?? '' }
  }
  const title = data.title || ((previewFields as { preview_title?: string }).preview_title ?? '').slice(0, 120) || (data.url ? new URL(data.url).hostname.replace(/^www\./, '') : '')
  if (!title) return { error: 'Give the note a title.' }

  const fields = { kind: data.kind, title, body: data.body, url: data.url || null, tags: [...new Set(data.tags.map((tag) => tag.toLowerCase()))], ...previewFields }
  const result = noteId
    ? await supabase.from('guide_notes').update(fields).eq('id', noteId).select('id').maybeSingle()
    : await supabase.from('guide_notes').insert(fields).select('id').single()
  if (result.error) return { error: /row-level security/i.test(result.error.message) ? 'Only tour guides can keep notes here.' : result.error.message }
  if (!result.data) return { error: 'That note could not be found.' }
  refresh(result.data.id)
  return { id: result.data.id, success: 'Saved.' }
}

export async function setNotePinned(noteId: string, pinned: boolean): Promise<NoteActionResult> {
  if (!uuid.safeParse(noteId).success) return { error: 'That note could not be found.' }
  const { supabase } = await signedIn()
  const { error } = await supabase.from('guide_notes').update({ pinned }).eq('id', noteId)
  if (error) return { error: error.message }
  refresh(noteId)
  return {}
}

export async function deleteNote(noteId: string): Promise<NoteActionResult> {
  if (!uuid.safeParse(noteId).success) return { error: 'That note could not be found.' }
  const { supabase, userId } = await signedIn()
  const { data: files } = await supabase.from('guide_note_files').select('path').eq('note_id', noteId).eq('owner_id', userId)
  const { data, error } = await supabase.from('guide_notes').delete().eq('id', noteId).eq('owner_id', userId).select('id')
  if (error) return { error: error.message }
  if (!data?.length) return { error: 'You can only delete your own notes.' }
  if (files?.length) await supabase.storage.from(NOTES_BUCKET).remove(files.map((file) => file.path))
  revalidatePath('/notes')
  return { success: 'Note deleted.' }
}

const fileSchema = z.object({
  noteId: uuid,
  path: z.string().regex(NOTE_FILE_PATH),
  name: z.string().trim().min(1).max(200),
  type: z.string().min(3).max(120),
  size: z.number().int().min(1).max(20 * 1024 * 1024),
})

/** Records a file the browser has already put in the notes bucket. */
export async function addNoteFile(input: z.input<typeof fileSchema>): Promise<NoteActionResult> {
  const parsed = fileSchema.safeParse(input)
  if (!parsed.success) return { error: 'That file could not be added.' }
  const { supabase, userId } = await signedIn()
  const data = parsed.data
  if (!data.path.startsWith(`${userId}/${data.noteId}/`) || !NOTE_FILE_TYPES[data.type]) return { error: 'That file could not be added.' }
  const { error } = await supabase.from('guide_note_files').insert({ note_id: data.noteId, path: data.path, name: data.name, mime_type: data.type, size_bytes: data.size })
  if (error) {
    await supabase.storage.from(NOTES_BUCKET).remove([data.path])
    return { error: error.message }
  }
  refresh(data.noteId)
  return { success: 'File added.' }
}

export async function deleteNoteFile(fileId: string): Promise<NoteActionResult> {
  if (!uuid.safeParse(fileId).success) return { error: 'That file could not be found.' }
  const { supabase, userId } = await signedIn()
  const { data, error } = await supabase.from('guide_note_files').delete().eq('id', fileId).eq('owner_id', userId).select('path, note_id')
  if (error) return { error: error.message }
  if (!data?.length) return { error: 'That file could not be found.' }
  await supabase.storage.from(NOTES_BUCKET).remove([data[0].path])
  refresh(data[0].note_id)
  return {}
}

export async function shareNote(noteId: string, email: string): Promise<NoteActionResult> {
  const parsed = z.object({ noteId: uuid, email: z.string().trim().email('Enter the email the person signed up with.').max(254) }).safeParse({ noteId, email })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check the email.' }
  const { supabase } = await signedIn()
  const { data, error } = await supabase.rpc('share_guide_note', { p_note_id: parsed.data.noteId, p_email: parsed.data.email })
  if (error) return { error: error.message }
  refresh(noteId)
  return { success: `Shared with ${data}.` }
}

/** The owner stops sharing with someone, or the person it was shared with removes it from their list. */
export async function unshareNote(noteId: string, userId: string): Promise<NoteActionResult> {
  if (!uuid.safeParse(noteId).success || !uuid.safeParse(userId).success) return { error: 'That share could not be found.' }
  const { supabase } = await signedIn()
  const { error } = await supabase.from('guide_note_shares').delete().eq('note_id', noteId).eq('shared_with', userId)
  if (error) return { error: error.message }
  refresh(noteId)
  return {}
}
