'use client'

import { useState, type FormEvent } from 'react'
import { inputClass, labelClass, primaryClass } from '@/components/form-classes'
import { useRun } from '@/components/use-run'
import { saveGroupProfile, type GroupProfileInput } from './actions'

export function GroupProfileForm({ profile, firstName, hasPhoto }: { profile: GroupProfileInput | null; firstName: string; hasPhoto: boolean }) {
  const { run, error, pending } = useRun()
  const [isOpen, setIsOpen] = useState(profile?.isOpen ?? false)
  const [editing, setEditing] = useState(!profile)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const text = (name: string) => String(form.get(name) ?? '')
    run(() => saveGroupProfile({ isOpen, showPhoto: form.has('showPhoto'), displayName: text('displayName'), intro: text('intro'), destinations: text('destinations'), dateFrom: text('dateFrom'), dateTo: text('dateTo') }), () => setEditing(false))
  }

  /** The switch saves at once when there is already a profile to open or close. */
  function toggle() {
    const next = !isOpen
    setIsOpen(next)
    if (profile && !editing) run(async () => {
      const result = await saveGroupProfile({ ...profile, isOpen: next })
      if (result.error) setIsOpen(!next)
      return result
    })
  }

  return (
    <section id="profile" aria-labelledby="group-profile-title" className="glass-panel mt-8 scroll-mt-24 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1 basis-64">
          <h2 id="group-profile-title" className="text-xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Your group profile</h2>
          <p className="mt-1 text-sm text-quiet">{isOpen ? 'Other signed-in guests can see this profile and invite you to their trips.' : 'Closed. Other guests cannot see you or invite you.'}</p>
        </div>
        <button type="button" role="switch" aria-checked={isOpen} disabled={pending} onClick={toggle} className="press inline-flex items-center gap-3 text-sm font-medium text-ink disabled:opacity-50">
          Open to requests
          <span aria-hidden="true" className={`flex h-7 w-12 items-center rounded-full p-1 ${isOpen ? 'justify-end bg-leaf-fill' : 'justify-start bg-line'}`}><span className="h-5 w-5 rounded-full bg-white" /></span>
        </button>
      </div>
      {!editing && profile ? (
        <div className="mt-4 text-sm">
          <p className="font-medium text-ink">{profile.displayName}</p>
          {profile.intro && <p className="mt-1 whitespace-pre-wrap text-soft">{profile.intro}</p>}
          {profile.destinations && <p className="mt-1 text-quiet">{profile.destinations}</p>}
          <button type="button" onClick={() => setEditing(true)} className="mt-3 font-medium text-leaf hover:underline">Edit profile</button>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className={labelClass}><span>Name others see</span><input name="displayName" required minLength={2} maxLength={40} defaultValue={profile?.displayName ?? firstName} className={inputClass} /></label>
          <label className={labelClass}><span>Where you want to go</span><input name="destinations" maxLength={120} defaultValue={profile?.destinations} placeholder="Penang, Taman Negara" className={inputClass} /></label>
          <label className={labelClass}><span>Free from</span><input name="dateFrom" type="date" defaultValue={profile?.dateFrom} className={inputClass} /></label>
          <label className={labelClass}><span>Free until</span><input name="dateTo" type="date" defaultValue={profile?.dateTo} className={inputClass} /></label>
          <label className={`${labelClass} sm:col-span-2`}><span>About you</span><textarea name="intro" rows={3} maxLength={300} defaultValue={profile?.intro} placeholder="Early riser, loves street food, easygoing about plans" className={inputClass} /></label>
          {hasPhoto && <label className="flex items-center gap-2 text-sm text-body sm:col-span-2"><input name="showPhoto" type="checkbox" defaultChecked={profile?.showPhoto} className="h-4 w-4" /> Show my profile photo</label>}
          <p className="text-xs text-quiet sm:col-span-2">Your country is shown too. Your full name, phone, email and age are not.</p>
          <button type="submit" disabled={pending} className={`${primaryClass} justify-self-start`}>{pending ? 'Saving…' : 'Save profile'}</button>
        </form>
      )}
      {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
    </section>
  )
}
