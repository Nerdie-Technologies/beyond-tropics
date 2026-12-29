'use server'

import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { CONTACT_TOPICS } from '@/lib/contact'
import type { ContactTopic } from '@/lib/supabase/database.types'

export type ContactState = { error?: string; sent?: boolean }

const schema = z.object({
  name: z.string().trim().min(2, 'Tell us your name.').max(100, 'Use a shorter name.'),
  email: z.string().trim().max(200).email('Enter an email address we can reply to.'),
  topic: z.enum(CONTACT_TOPICS.map((item) => item.value) as [ContactTopic, ...ContactTopic[]]),
  message: z.string().trim().min(10, 'Write a little more, so we can help.').max(4000, 'Keep your message under 4,000 characters.'),
})

export async function sendContactMessage(_previous: ContactState, formData: FormData): Promise<ContactState> {
  // People never fill in this hidden field; automated spam usually does.
  if (String(formData.get('website') ?? '')) return { sent: true }

  const parsed = schema.safeParse({
    name: formData.get('name'),
    email: formData.get('email'),
    topic: formData.get('topic') || 'general',
    message: formData.get('message'),
  })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check your message.' }

  const supabase = await createClient()
  const { error } = await supabase.from('contact_messages').insert({
    name: parsed.data.name,
    email: parsed.data.email,
    topic: parsed.data.topic,
    message: parsed.data.message,
  })
  if (error) return { error: 'Your message could not be sent just now. Please try again in a moment.' }
  return { sent: true }
}
