import type { ContactTopic } from '@/lib/supabase/database.types'

/** What a Contact page message is about, in the order the form lists them. */
export const CONTACT_TOPICS: { value: ContactTopic; label: string }[] = [
  { value: 'general', label: 'A general question' },
  { value: 'booking', label: 'A booking or trip request' },
  { value: 'guide', label: 'Becoming or working as a tour guide' },
  { value: 'agency', label: 'Registering or running an agency' },
  { value: 'partnership', label: 'Partnerships and the local directory' },
  { value: 'privacy', label: 'Privacy and my data' },
  { value: 'other', label: 'Something else' },
]

export function contactTopicLabel(topic: string) {
  return CONTACT_TOPICS.find((item) => item.value === topic)?.label ?? 'Something else'
}
