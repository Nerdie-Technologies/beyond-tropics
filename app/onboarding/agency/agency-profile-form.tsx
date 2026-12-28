'use client'

import { useActionState } from 'react'
import { saveAgencyProfile, type AgencyOnboardingState } from './actions'

const initialState: AgencyOnboardingState = {}

export function AgencyProfileForm({
  initial,
}: {
  initial: { agencyName: string; registrationNumber: string; companyBio: string; avatarUrl: string }
}) {
  const [state, formAction, isPending] = useActionState(saveAgencyProfile, initialState)
  return (
    <form action={formAction} className="mt-7 space-y-5 border-y border-[#CFCFC4] py-6">
      <Field label="Agency name" name="agencyName" required defaultValue={initial.agencyName} placeholder="Your company name" />
      <Field label="Business registration number" name="registrationNumber" defaultValue={initial.registrationNumber} placeholder="Optional" />
      <Field label="Logo or profile image URL" name="avatarUrl" type="url" defaultValue={initial.avatarUrl} placeholder="https://…" />
      <label className="block space-y-2 text-sm font-medium text-[#425349]" htmlFor="companyBio">
        Company bio
        <textarea id="companyBio" name="companyBio" rows={5} maxLength={1200} defaultValue={initial.companyBio} placeholder="Tell travelers what your agency specializes in." className={inputClass} />
      </label>
      {state.error && <p role="alert" className="text-sm text-[#A43A2E]">{state.error}</p>}
      {state.fieldErrors && Object.values(state.fieldErrors).flat().map((error) => <p role="alert" key={error} className="text-sm text-[#A43A2E]">{error}</p>)}
      <button type="submit" disabled={isPending} className="h-11 bg-[#163A2E] px-5 text-sm font-medium text-white hover:bg-[#27573F] disabled:opacity-50">{isPending ? 'Saving profile…' : 'Save and continue'}</button>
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
    <label htmlFor={name} className="block space-y-2 text-sm font-medium text-[#425349]">
      {label}
      <input id={name} name={name} type={type} required={required} defaultValue={defaultValue} placeholder={placeholder} className={inputClass} />
    </label>
  )
}

const inputClass = 'w-full border border-[#CFD4CC] bg-white px-3 py-2.5 text-sm text-[#25392C] placeholder:text-[#A0A69E] focus:border-[#3B765B] focus:outline-none focus:ring-2 focus:ring-[#3B765B]/15'
