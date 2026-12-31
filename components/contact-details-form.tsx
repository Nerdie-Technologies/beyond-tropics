'use client'

import { useActionState } from 'react'
import { Mail, Phone } from 'lucide-react'
import { changeEmail, changePhone, type ContactState } from '@/app/settings/actions'
import { inputClass, labelClass, primaryClass } from '@/components/form-classes'
import { SUPPORT_EMAIL } from '@/lib/account'

const initialState: ContactState = {}

/**
 * The two profile details people change themselves: their sign-in email
 * (confirmed by a link) and their phone number.
 */
export function ContactDetailsForm({ email, pendingEmail, phone }: { email: string; pendingEmail: string | null; phone: string | null }) {
  const [emailState, emailAction, emailPending] = useActionState(changeEmail, initialState)
  const [phoneState, phoneAction, phonePending] = useActionState(changePhone, initialState)

  return (
    <div className="grid gap-6">
      <form action={emailAction} className="grid gap-2">
        <label className={labelClass}>
          <span className="flex items-center gap-2"><Mail className="h-4 w-4 text-clay" /> Email address</span>
          <input name="email" type="email" autoComplete="email" required defaultValue={email} className={inputClass} />
        </label>
        <p className="text-xs text-quiet">You sign in with this address. We send a link to the new address, and it changes once you open the link.</p>
        {pendingEmail && !emailState.success && <p role="status" className="text-xs text-amber">Waiting for you to open the link we sent to {pendingEmail}.</p>}
        {emailState.error && <p role="alert" className="text-sm text-danger">{emailState.error}</p>}
        {emailState.success && <p role="status" className="text-sm text-leaf">{emailState.success}</p>}
        <button type="submit" disabled={emailPending} className={`${primaryClass} justify-self-start`}>{emailPending ? 'Sending link…' : 'Change email'}</button>
      </form>

      <form action={phoneAction} className="grid gap-2 border-t border-line-soft pt-6">
        <label className={labelClass}>
          <span className="flex items-center gap-2"><Phone className="h-4 w-4 text-clay" /> Phone number</span>
          <input name="phone" type="tel" autoComplete="tel" required defaultValue={phone ?? ''} placeholder="+60 12-345 6789" className={inputClass} />
        </label>
        {phoneState.error && <p role="alert" className="text-sm text-danger">{phoneState.error}</p>}
        {phoneState.success && <p role="status" className="text-sm text-leaf">{phoneState.success}</p>}
        <button type="submit" disabled={phonePending} className={`${primaryClass} justify-self-start`}>{phonePending ? 'Saving…' : 'Save phone number'}</button>
      </form>

      <SupportNote />
    </div>
  )
}

/** How to change any other profile detail. */
export function SupportNote() {
  return (
    <p className="rounded-2xl bg-inset px-4 py-4 text-sm text-soft">
      To change anything else on your profile, such as your name or business details, email{' '}
      <a href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('Change to my profile details')}`} className="font-medium text-leaf hover:underline">{SUPPORT_EMAIL}</a>{' '}
      from the address you sign in with and tell us what should change.
    </p>
  )
}
