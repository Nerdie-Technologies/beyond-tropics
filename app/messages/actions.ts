'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { baseType, CHAT_FILE_TYPES, CHAT_PATH, cloudProvider, isReaction, MAX_CHAT_FILE_BYTES, MAX_VOICE_MS, STATUS_BACKGROUNDS } from '@/lib/chat'

export type MessageActionState = { error?: string; success?: string }

async function requireUser() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')
  return { supabase, userId: user.id }
}

export async function sendConversationMessage(
  _previousState: MessageActionState,
  formData: FormData,
): Promise<MessageActionState> {
  const { supabase, userId } = await requireUser()
  const parsed = z.object({
    conversationId: z.string().uuid(),
    body: z.string().trim().min(1, 'Write a message first.').max(4000),
    replyTo: z.string().uuid().optional(),
  }).safeParse({
    conversationId: formData.get('conversationId'),
    body: formData.get('body'),
    replyTo: formData.get('replyTo') || undefined,
  })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check your message.' }

  const { error } = await supabase.from('messages').insert({
    conversation_id: parsed.data.conversationId,
    sender_id: userId,
    body: parsed.data.body,
    ...(parsed.data.replyTo ? { reply_to_id: parsed.data.replyTo } : {}),
  })
  if (error) return { error: friendlyChatError(error.message) }
  revalidatePath(`/messages/${parsed.data.conversationId}`)
  return { success: 'Message sent.' }
}

export async function addConversationGuest(
  _previousState: MessageActionState,
  formData: FormData,
): Promise<MessageActionState> {
  const { supabase } = await requireUser()
  const parsed = z.object({
    conversationId: z.string().uuid(),
    email: z.string().trim().email().max(254),
  }).safeParse({
    conversationId: formData.get('conversationId'),
    email: formData.get('email'),
  })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Enter the guest account email.' }

  const { error } = await supabase.rpc('add_booking_group_guest', {
    p_conversation_id: parsed.data.conversationId,
    p_guest_email: parsed.data.email,
  })
  if (error) return { error: error.message }
  revalidatePath(`/messages/${parsed.data.conversationId}`)
  return { success: 'Guest added to this group chat.' }
}

/** Turns a database refusal into words for the person writing. */
function friendlyChatError(message: string) {
  if (/row-level security/i.test(message)) return 'This chat is paused, so new messages can’t be sent right now.'
  if (/reply to a message in this chat/i.test(message)) return 'That message is no longer in this chat.'
  return message
}

const attachmentSchema = z.object({
  conversationId: z.string().uuid(),
  kind: z.enum(['voice', 'file', 'image']),
  path: z.string().regex(CHAT_PATH),
  name: z.string().trim().min(1).max(200),
  type: z.string().min(3).max(120),
  size: z.number().int().min(1).max(MAX_CHAT_FILE_BYTES),
  durationMs: z.number().int().min(0).max(MAX_VOICE_MS + 5000).optional(),
  caption: z.string().trim().max(4000).optional(),
  replyTo: z.string().uuid().optional(),
})

/** Records a file the browser has already put in the chat bucket. */
export async function sendAttachmentMessage(input: z.input<typeof attachmentSchema>): Promise<MessageActionState> {
  const { supabase, userId } = await requireUser()
  const parsed = attachmentSchema.safeParse(input)
  if (!parsed.success) return { error: 'That file could not be sent.' }
  const data = parsed.data
  const type = baseType(data.type)
  if (!CHAT_FILE_TYPES[type]) return { error: 'This kind of file can’t be sent in chats.' }
  if (!data.path.startsWith(`${data.conversationId}/${userId}/`)) return { error: 'That file could not be sent.' }

  const { error } = await supabase.from('messages').insert({
    conversation_id: data.conversationId,
    sender_id: userId,
    body: data.caption ?? '',
    kind: data.kind,
    attachment_path: data.path,
    attachment_name: data.name,
    attachment_type: type,
    attachment_size: data.size,
    duration_ms: data.kind === 'voice' ? data.durationMs ?? 0 : null,
    ...(data.replyTo ? { reply_to_id: data.replyTo } : {}),
  })
  if (error) {
    await supabase.storage.from('chat-attachments').remove([data.path])
    return { error: friendlyChatError(error.message) }
  }
  revalidatePath(`/messages/${data.conversationId}`)
  return { success: 'Sent.' }
}

/** Shares a Google Drive, Dropbox, OneDrive or iCloud link (or any https link) in a chat. */
export async function sendCloudLink(
  _previousState: MessageActionState,
  formData: FormData,
): Promise<MessageActionState> {
  const { supabase, userId } = await requireUser()
  const parsed = z.object({
    conversationId: z.string().uuid(),
    url: z.string().trim().url('Paste the full link, starting with https://').max(1000).refine((value) => value.startsWith('https://'), 'Only https:// links can be shared.'),
    note: z.string().trim().max(4000).optional(),
    replyTo: z.string().uuid().optional(),
  }).safeParse({
    conversationId: formData.get('conversationId'),
    url: formData.get('url'),
    note: formData.get('note') || undefined,
    replyTo: formData.get('replyTo') || undefined,
  })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check the link.' }

  const { error } = await supabase.from('messages').insert({
    conversation_id: parsed.data.conversationId,
    sender_id: userId,
    body: parsed.data.note ?? '',
    kind: 'cloud',
    link_url: parsed.data.url,
    attachment_name: cloudProvider(parsed.data.url),
    ...(parsed.data.replyTo ? { reply_to_id: parsed.data.replyTo } : {}),
  })
  if (error) return { error: friendlyChatError(error.message) }
  revalidatePath(`/messages/${parsed.data.conversationId}`)
  return { success: 'Link shared.' }
}

/** Adds or removes one of the viewer's reactions on a message. */
export async function toggleReaction(conversationId: string, messageId: string, emoji: string, add: boolean): Promise<MessageActionState> {
  const { supabase, userId } = await requireUser()
  if (!z.string().uuid().safeParse(messageId).success || !z.string().uuid().safeParse(conversationId).success || !isReaction(emoji)) return { error: 'That reaction could not be saved.' }
  const { error } = add
    ? await supabase.from('message_reactions').insert({ message_id: messageId, emoji })
    : await supabase.from('message_reactions').delete().eq('message_id', messageId).eq('user_id', userId).eq('emoji', emoji)
  if (error && !/duplicate key/i.test(error.message)) return { error: friendlyChatError(error.message) }
  revalidatePath(`/messages/${conversationId}`)
  return {}
}

/** Notes that the viewer has seen the chat up to now, for read receipts. */
export async function markConversationRead(conversationId: string) {
  if (!z.string().uuid().safeParse(conversationId).success) return
  const { supabase } = await requireUser()
  await supabase.rpc('mark_conversation_read', { p_conversation_id: conversationId })
}

/** Pauses a chat after the trip, or opens it again. Hosts and administrators only. */
export async function setConversationClosed(conversationId: string, closed: boolean): Promise<MessageActionState> {
  if (!z.string().uuid().safeParse(conversationId).success) return { error: 'Choose a chat.' }
  const { supabase } = await requireUser()
  const { error } = await supabase.rpc('set_conversation_closed', { p_conversation_id: conversationId, p_closed: closed })
  if (error) return { error: error.message }
  revalidatePath(`/messages/${conversationId}`)
  revalidatePath('/messages')
  return { success: closed ? 'Chat paused.' : 'Chat opened again.' }
}

// Status updates -------------------------------------------------------------------

const statusSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('text'), body: z.string().trim().min(1, 'Write something first.').max(500), background: z.enum(STATUS_BACKGROUNDS) }),
  z.object({ kind: z.literal('photo'), body: z.string().trim().max(500), photoPath: z.string().regex(/^[0-9a-f-]{36}\/[a-z0-9-]+\.(jpg|png|webp)$/) }),
])

export async function postStatus(input: z.input<typeof statusSchema>): Promise<MessageActionState> {
  const { supabase, userId } = await requireUser()
  const parsed = statusSchema.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check your status.' }
  const data = parsed.data
  if (data.kind === 'photo' && !data.photoPath.startsWith(`${userId}/`)) return { error: 'That photo could not be used.' }
  const { error } = await supabase.from('status_updates').insert(
    data.kind === 'text'
      ? { kind: 'text', body: data.body, background: data.background }
      : { kind: 'photo', body: data.body, photo_path: data.photoPath },
  )
  if (error) {
    if (data.kind === 'photo') await supabase.storage.from('status-media').remove([data.photoPath])
    return { error: /row-level security/i.test(error.message) ? 'You can have up to 30 updates at once. Delete one first.' : error.message }
  }
  revalidatePath('/messages')
  return { success: 'Status posted. It disappears after 24 hours.' }
}

export async function deleteStatus(statusId: string): Promise<MessageActionState> {
  if (!z.string().uuid().safeParse(statusId).success) return { error: 'Choose an update.' }
  const { supabase, userId } = await requireUser()
  const { data } = await supabase.from('status_updates').select('photo_path').eq('id', statusId).eq('author_id', userId).maybeSingle()
  const { error } = await supabase.from('status_updates').delete().eq('id', statusId).eq('author_id', userId)
  if (error) return { error: error.message }
  if (data?.photo_path) await supabase.storage.from('status-media').remove([data.photo_path])
  revalidatePath('/messages')
  return { success: 'Status deleted.' }
}

export async function markStatusViewed(statusId: string) {
  if (!z.string().uuid().safeParse(statusId).success) return
  const { supabase } = await requireUser()
  await supabase.rpc('mark_status_viewed', { p_status_id: statusId })
}

export async function listStatusViewers(statusId: string) {
  if (!z.string().uuid().safeParse(statusId).success) return []
  const { supabase } = await requireUser()
  const { data } = await supabase.rpc('status_viewers', { p_status_id: statusId })
  return (data ?? []).map((row) => ({ name: row.display_name, viewedAt: row.viewed_at }))
}
