'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { inputClass, labelClass, primaryClass, smallClass } from '@/components/form-classes'
import { useRun } from '@/components/use-run'
import { addContributor, removeContributor, setContributorPublish } from '../actions'

export function AddContributorForm() {
  const router = useRouter()
  const form = useRef<HTMLFormElement>(null)
  const { run, error, pending } = useRun()
  const [notice, setNotice] = useState('')

  return (
    <form
      ref={form}
      onSubmit={(event) => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        setNotice('')
        run(() => addContributor(data), () => { form.current?.reset(); setNotice('Added.'); router.refresh() })
      }}
      className="glass-panel mt-6 space-y-3 p-5"
    >
      <label className={labelClass}><span>Email they signed up with</span><input name="email" type="email" required autoComplete="off" className={inputClass} /></label>
      <label className="flex items-center gap-2 text-sm text-body"><input name="canPublish" type="checkbox" className="h-4 w-4" /> They may publish posts too (editor)</label>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      {notice && !error && <p role="status" className="text-sm text-leaf">{notice}</p>}
      <button type="submit" disabled={pending} className={primaryClass}>{pending ? 'Adding…' : 'Add'}</button>
    </form>
  )
}

export function ContributorControls({ userId, canPublish }: { userId: string; canPublish: boolean }) {
  const router = useRouter()
  const { run, error, pending } = useRun()
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" disabled={pending} onClick={() => run(() => setContributorPublish(userId, !canPublish), () => router.refresh())} className={smallClass}>{canPublish ? 'Make contributor' : 'Make editor'}</button>
      <button type="button" disabled={pending} onClick={() => { if (window.confirm('Stop this account writing posts? Their posts stay.')) run(() => removeContributor(userId), () => router.refresh()) }} className={`${smallClass} text-danger`}>Remove</button>
      {error && <p role="alert" className="w-full text-sm text-danger">{error}</p>}
    </div>
  )
}
