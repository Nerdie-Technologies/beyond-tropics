'use client'

import { useActionState } from 'react'
import { useSearchParams } from 'next/navigation'
import { CheckCircle2 } from 'lucide-react'
import { inputClass, labelClass, primaryClass } from '@/components/form-classes'
import { CONTACT_TOPICS } from '@/lib/contact'
import { sendContactMessage, type ContactState } from './actions'

export function ContactForm() {
  const params = useSearchParams()
  const requested = params.get('topic')
  const topic = CONTACT_TOPICS.some((item) => item.value === requested) ? requested! : 'general'
  const [state, action, pending] = useActionState<ContactState, FormData>(sendContactMessage, {})

  if (state.sent) {
    return (
      <div role="status" className="glass-panel flex flex-col items-start gap-3 p-6">
        <CheckCircle2 className="h-8 w-8 text-leaf" />
        <h2 className="type-h3 text-ink">Thank you, your message is on its way</h2>
        <p className="text-sm text-soft">Our team reads every message and will reply to the email address you gave.</p>
      </div>
    )
  }

  return (
    <form action={action} className="glass-panel space-y-5 p-5 sm:p-6">
      <div className="grid gap-5 sm:grid-cols-2">
        <label className={labelClass}><span>Your name</span><input name="name" required minLength={2} maxLength={100} autoComplete="name" className={inputClass} /></label>
        <label className={labelClass}><span>Email address</span><input name="email" type="email" required maxLength={200} autoComplete="email" className={inputClass} /></label>
      </div>
      <label className={labelClass}><span>What is it about?</span>
        <select name="topic" defaultValue={topic} className={inputClass}>
          {CONTACT_TOPICS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
      </label>
      <label className={labelClass}><span>Message</span><textarea name="message" required minLength={10} maxLength={4000} rows={6} className={inputClass} /></label>
      {/* Hidden from people; catches automated spam. */}
      <label aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
      {state.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-xs text-quiet">We use your details only to reply to you. See our <a href="/privacy" className="underline underline-offset-4">Privacy Policy</a>.</p>
        <button type="submit" disabled={pending} className={primaryClass}>{pending ? 'Sending…' : 'Send message'}</button>
      </div>
    </form>
  )
}
