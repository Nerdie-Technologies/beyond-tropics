'use client'

import { useActionState } from 'react'
import { changePassword, type PasswordState } from './actions'

const initialState: PasswordState = {}

export function PasswordForm({ email }: { email: string }) {
  const [state, formAction, isPending] = useActionState(changePassword, initialState)
  return (
    <form action={formAction} className="grid gap-4 sm:max-w-sm">
      {/* Lets password managers match the new password to the right account. */}
      <input type="email" name="username" autoComplete="username" defaultValue={email} readOnly hidden />
      <PasswordField name="currentPassword" label="Current password" autoComplete="current-password" errors={state.fieldErrors?.currentPassword} />
      <PasswordField name="newPassword" label="New password" hint="At least 8 characters" autoComplete="new-password" errors={state.fieldErrors?.newPassword} />
      <PasswordField name="confirmPassword" label="Confirm new password" autoComplete="new-password" errors={state.fieldErrors?.confirmPassword} />
      {state.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      {state.success && <p role="status" className="text-sm text-leaf">{state.success}</p>}
      <button type="submit" disabled={isPending} className="press h-11 justify-self-start rounded-full bg-brand px-6 text-sm font-medium text-white hover:bg-brand-hover disabled:opacity-50">
        {isPending ? 'Changing…' : 'Change password'}
      </button>
    </form>
  )
}

function PasswordField({ name, label, hint, autoComplete, errors }: { name: string; label: string; hint?: string; autoComplete: string; errors?: string[] }) {
  const describedBy = errors?.length ? `${name}-error` : hint ? `${name}-hint` : undefined
  return (
    <div>
      <label htmlFor={name} className="text-sm font-medium text-ink">{label}</label>
      <input id={name} name={name} type="password" autoComplete={autoComplete} required aria-invalid={Boolean(errors?.length)} aria-describedby={describedBy} className="mt-1.5 h-11 w-full rounded-xl border border-line bg-surface px-3 text-body focus:border-leaf focus:outline-none focus:ring-2 focus:ring-leaf/25 aria-invalid:border-danger" />
      {errors?.length
        ? <p id={`${name}-error`} role="alert" className="mt-1.5 text-sm text-danger">{errors[0]}</p>
        : hint && <p id={`${name}-hint`} className="mt-1.5 text-xs text-quiet">{hint}</p>}
    </div>
  )
}
