'use client'

import { useActionState } from 'react'
import { resendConfirmation, type ActionState } from '@/app/auth/actions'

const initialState: ActionState & { success?: string } = {}

export function ResendForm() {
  const [state, formAction, isPending] = useActionState(resendConfirmation, initialState)
  if (state.success) return <p role="status" className="mt-6 text-sm font-medium text-leaf">{state.success}</p>
  return (
    <form action={formAction} className="mt-6 space-y-3 text-left">
      <label htmlFor="resend-email" className="text-sm font-medium text-ink">Email</label>
      <input id="resend-email" name="email" type="email" autoComplete="email" required className="h-11 w-full rounded-xl border border-line bg-surface px-3 text-body focus:border-leaf focus:outline-none focus:ring-2 focus:ring-leaf/25" />
      {(state.error ?? state.fieldErrors?.email?.[0]) && <p role="alert" className="text-sm text-danger">{state.error ?? state.fieldErrors?.email?.[0]}</p>}
      <button type="submit" disabled={isPending} className="press h-11 w-full rounded-full bg-brand px-6 text-sm font-medium text-white hover:bg-brand-hover disabled:opacity-50">{isPending ? 'Sending…' : 'Send a new link'}</button>
    </form>
  )
}
