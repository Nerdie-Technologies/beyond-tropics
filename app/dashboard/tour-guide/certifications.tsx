'use client'

import Link from 'next/link'
import { startTransition, useActionState, useState, useTransition, type FormEvent, type ReactNode } from 'react'
import { BellOff, Pencil, Plus, ShieldCheck, Trash2 } from 'lucide-react'
import { Modal } from '@/components/modal'
import { certificationStage, DEFAULT_REMIND_DAYS, expiryPhrase, REMIND_OPTIONS, sortCertifications, type Certification, type CertificationStage } from '@/lib/certifications'
import { deleteCertification, saveCertification, type CertificationActionState } from './certification-actions'

const initialState: CertificationActionState = {}
const dateFormat = new Intl.DateTimeFormat('en-MY', { dateStyle: 'medium' })
const formatDay = (day: string) => dateFormat.format(new Date(`${day}T12:00:00`))

const BADGE: Record<CertificationStage, string> = {
  expired: 'bg-bad text-danger',
  final_week: 'bg-bad text-danger',
  due: 'bg-warn text-amber',
  valid: 'bg-good text-leaf',
  none: 'bg-inset text-soft',
}

function badgeText(cert: Certification, stage: CertificationStage, today: string) {
  if (!cert.expires_on) return 'No expiry'
  if (stage === 'valid') return `Valid until ${formatDay(cert.expires_on)}`
  const phrase = expiryPhrase(cert.expires_on, today)
  return phrase.charAt(0).toUpperCase() + phrase.slice(1)
}

/** How many tracked items need renewing soon or have expired. */
export function countNeedingRenewal(certs: Certification[], today: string) {
  return certs.filter((cert) => ['due', 'final_week', 'expired'].includes(certificationStage(cert, today))).length
}

export function Certifications({ certifications, today, remindersOn }: { certifications: Certification[]; today: string; remindersOn: boolean }) {
  const [editing, setEditing] = useState<Certification | 'new' | null>(null)
  const close = () => setEditing(null)
  const sorted = sortCertifications(certifications)

  return (
    <section id="certifications" aria-labelledby="certifications-title" className="scroll-mt-24 mt-8 glass-panel">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line-soft px-5 py-4">
        <div>
          <p className="text-xs font-semibold uppercase text-clay">Only you can see these</p>
          <h2 id="certifications-title" className="mt-1 text-xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Certifications and licences</h2>
          <p className="mt-1 text-sm text-body">Track expiry dates and get a reminder under the bell before each one runs out.</p>
        </div>
        <button type="button" onClick={() => setEditing('new')} className="press inline-flex h-10 items-center gap-2 rounded-full bg-brand px-4 text-sm font-medium text-white hover:bg-brand-hover"><Plus className="h-4 w-4" /> Add certification</button>
      </div>
      {!remindersOn && (
        <p className="flex items-center gap-2 border-b border-line-soft px-5 py-3 text-sm text-quiet">
          <BellOff className="h-4 w-4 shrink-0" />
          <span>Renewal reminders are off. <Link href="/settings#notifications" className="font-medium text-leaf hover:underline">Turn them on in Settings</Link></span>
        </p>
      )}
      {sorted.length ? (
        <ul className="divide-y divide-line-soft">
          {sorted.map((cert) => <CertificationRow key={cert.id} cert={cert} today={today} onEdit={() => setEditing(cert)} />)}
        </ul>
      ) : (
        <div className="px-5 py-8 text-center text-sm text-quiet">
          <ShieldCheck className="mx-auto mb-2 h-6 w-6 text-faint" />
          Add your tourist guide licence, first aid certificate or any other permit with an expiry date, and you will be reminded before it needs renewing.
        </div>
      )}

      <Modal open={editing !== null} onClose={close} eyebrow="Certifications and licences" title={editing === 'new' ? 'Add a certification' : 'Edit certification'}>
        <CertificationForm cert={editing === 'new' || editing === null ? undefined : editing} onSaved={close} />
      </Modal>
    </section>
  )
}

function CertificationRow({ cert, today, onEdit }: { cert: Certification; today: string; onEdit: () => void }) {
  const [error, setError] = useState('')
  const [deleting, startDeleting] = useTransition()
  const stage = certificationStage(cert, today)

  function remove() {
    if (!window.confirm(`Delete “${cert.name}”? This cannot be undone.`)) return
    setError('')
    startDeleting(async () => {
      const result = await deleteCertification(cert.id).catch(() => ({ error: 'The certification could not be deleted. Try again.' }))
      if (result.error) setError(result.error)
    })
  }

  const details = [
    cert.issuer,
    cert.reference_number && `No. ${cert.reference_number}`,
    cert.issued_on && `Issued ${formatDay(cert.issued_on)}`,
    cert.expires_on && stage !== 'valid' && `Expiry ${formatDay(cert.expires_on)}`,
  ].filter(Boolean).join(' · ')

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-ink">{cert.name}</p>
        {details && <p className="mt-1 text-xs text-quiet">{details}</p>}
        {cert.notes && <p className="mt-1 text-xs text-soft">{cert.notes}</p>}
        {error && <p role="alert" className="mt-1 text-xs text-danger">{error}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <span className={`mr-2 rounded-full px-2.5 py-1 text-xs font-medium ${BADGE[stage]}`}>{badgeText(cert, stage, today)}</span>
        <button type="button" onClick={onEdit} aria-label={`Edit ${cert.name}`} className="press grid h-9 w-9 place-items-center rounded-full text-soft hover:bg-inset"><Pencil className="h-4 w-4" /></button>
        <button type="button" onClick={remove} disabled={deleting} aria-label={`Delete ${cert.name}`} className="press grid h-9 w-9 place-items-center rounded-full text-danger hover:bg-bad disabled:opacity-50"><Trash2 className="h-4 w-4" /></button>
      </div>
    </li>
  )
}

function CertificationForm({ cert, onSaved }: { cert?: Certification; onSaved: () => void }) {
  const [state, submit, isPending] = useActionState(async (previous: CertificationActionState, formData: FormData) => {
    const result = await saveCertification(previous, formData)
    if (result.success) onSaved()
    return result
  }, initialState)

  // Submitting by hand keeps what was typed when the server finds a mistake.
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    startTransition(() => submit(formData))
  }

  const remindDays = cert?.remind_days_before ?? DEFAULT_REMIND_DAYS
  const options: readonly number[] = REMIND_OPTIONS.includes(remindDays as (typeof REMIND_OPTIONS)[number]) ? REMIND_OPTIONS : [...REMIND_OPTIONS, remindDays].sort((a, b) => a - b)

  return (
    <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2">
      {cert && <input type="hidden" name="certificationId" value={cert.id} />}
      <Field label="Certification or licence" wide><input name="name" required minLength={2} maxLength={120} defaultValue={cert?.name} placeholder="Tourist guide licence" className={inputClass} /></Field>
      <Field label="Issued by (optional)"><input name="issuer" maxLength={120} defaultValue={cert?.issuer} placeholder="MOTAC" className={inputClass} /></Field>
      <Field label="Licence or certificate number (optional)"><input name="referenceNumber" maxLength={80} defaultValue={cert?.reference_number} className={inputClass} /></Field>
      <Field label="Issued on (optional)"><input name="issuedOn" type="date" defaultValue={cert?.issued_on ?? ''} className={inputClass} /></Field>
      <Field label="Expires on (leave empty if it never expires)"><input name="expiresOn" type="date" defaultValue={cert?.expires_on ?? ''} className={inputClass} /></Field>
      <Field label="Remind me" wide>
        <select name="remindDays" defaultValue={remindDays} className={inputClass}>
          {options.map((days) => <option key={days} value={days}>{days} days before it expires</option>)}
        </select>
        <span className="block text-xs font-normal text-quiet">You get a second reminder in the last week, and another when it expires.</span>
      </Field>
      <Field label="Notes (optional)" wide><textarea name="notes" rows={2} maxLength={500} defaultValue={cert?.notes} placeholder="Renewal needs a refresher course and two photos" className={inputClass} /></Field>
      {state.error && <p role="alert" className="text-sm text-danger sm:col-span-2">{state.error}</p>}
      <div className="flex justify-end border-t border-line-soft pt-4 sm:col-span-2">
        <button type="submit" disabled={isPending} className="press h-10 rounded-full bg-brand px-5 text-sm font-medium text-white hover:bg-brand-hover disabled:opacity-50">{isPending ? 'Saving…' : cert ? 'Save changes' : 'Add certification'}</button>
      </div>
    </form>
  )
}

function Field({ label, wide = false, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return <label className={`block space-y-1.5 text-xs font-medium text-soft ${wide ? 'sm:col-span-2' : ''}`}><span>{label}</span>{children}</label>
}

const inputClass = 'w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-faint focus:border-leaf focus:outline-none focus:ring-2 focus:ring-leaf/15'
