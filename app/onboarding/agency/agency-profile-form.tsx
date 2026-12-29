'use client'

import { useActionState } from 'react'
import { ProfilePhotoManager } from '@/components/profile-photo-manager'
import { saveAgencyProfile, type AgencyOnboardingState } from './actions'

const initialState: AgencyOnboardingState = {}

export function AgencyProfileForm({
  initial,
}: {
  initial: { agencyName: string; registrationNumber: string; companyBio: string; avatarUrl: string | null; avatarPath: string | null }
}) {
  const [state, formAction, isPending] = useActionState(saveAgencyProfile, initialState)
  return (
    <form action={formAction} className="glass-panel space-y-6 p-4 sm:p-8">
      <Field label="Agency name" name="agencyName" required defaultValue={initial.agencyName} placeholder="Your company name" />
      <Field label="Business registration number" name="registrationNumber" defaultValue={initial.registrationNumber} placeholder="Optional" />
      <div className="space-y-2 text-sm font-medium text-soft">
        <p>Logo or profile photo</p>
        <ProfilePhotoManager name={initial.agencyName} avatarUrl={initial.avatarUrl} avatarPath={initial.avatarPath} />
      </div>
      <label className="block space-y-2 text-sm font-medium text-soft" htmlFor="companyBio">
        Company bio
        <textarea id="companyBio" name="companyBio" rows={5} maxLength={1200} defaultValue={initial.companyBio} placeholder="Tell travelers what your agency specializes in." className={inputClass} />
      </label>
      {state.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      {state.fieldErrors && Object.values(state.fieldErrors).flat().map((error) => <p role="alert" key={error} className="text-sm text-danger">{error}</p>)}
      <button type="submit" disabled={isPending} className="press h-12 rounded-full bg-brand px-6 text-sm font-medium text-white hover:bg-brand-hover disabled:opacity-50">{isPending ? 'Saving profile…' : 'Save and continue'}</button>
    </form>
  )
}

function Field({
  label,
  name,
  required,
  type = 'text',
  defaultValue,
  placeholder,
}: {
  label: string
  name: string
  required?: boolean
  type?: string
  defaultValue: string
  placeholder: string
}) {
  return (
    <label htmlFor={name} className="block space-y-2 text-sm font-medium text-soft">
      {label}
      <input id={name} name={name} type={type} required={required} defaultValue={defaultValue} placeholder={placeholder} className={inputClass} />
    </label>
  )
}

const inputClass = 'w-full border border-line bg-surface px-4 py-2 text-sm text-ink placeholder:text-faint focus:border-leaf focus:outline-none focus:ring-2 focus:ring-leaf/15 rounded-xl'
