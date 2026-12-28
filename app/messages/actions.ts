'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'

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
  }).safeParse({
    conversationId: formData.get('conversationId'),
    body: formData.get('body'),
  })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check your message.' }

  const { error } = await supabase.from('messages').insert({
    conversation_id: parsed.data.conversationId,
    sender_id: userId,
    body: parsed.data.body,
  })
  if (error) return { error: error.message }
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
