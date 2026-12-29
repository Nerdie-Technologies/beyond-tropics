'use client'

import { useRef, useState, type FormEvent } from 'react'
import { QrCode } from 'lucide-react'
import { removePayoutDetails, savePayoutDetails } from '@/app/dashboard/payout-actions'
import { inputClass, labelClass, outlineClass, primaryClass, smallClass } from '@/components/form-classes'
import { useRun } from '@/components/use-run'
import { createClient } from '@/lib/supabase/client'
import { MAX_PHOTO_BYTES, PHOTO_ACCEPT, PHOTO_TYPES } from '@/lib/uploads'

type Payout = { accountName: string; duitnowId: string; qrPath: string | null; qrUrl: string | null }

export function PayoutForm({ initial }: { initial: Payout | null }) {
  const { run, error, setError, pending } = useRun()
  const fileInput = useRef<HTMLInputElement>(null)
  const [qr, setQr] = useState({ path: initial?.qrPath ?? null, url: initial?.qrUrl ?? null })
  const [uploading, setUploading] = useState(false)
  const [saved, setSaved] = useState(false)

  async function upload(file: File | undefined) {
    if (!file) return
    setError('')
    setSaved(false)
    const extension = PHOTO_TYPES[file.type]
    if (!extension) return setError('Choose a JPG, PNG, or WebP image.')
    if (file.size > MAX_PHOTO_BYTES) return setError('The image must be 5 MB or smaller.')
    setUploading(true)
    try {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return setError('Sign in again before changing this.')
      const path = `${user.id}/${crypto.randomUUID()}.${extension}`
      const { error: uploadError } = await supabase.storage.from('payment-qr').upload(path, file, { contentType: file.type })
      if (uploadError) return setError(uploadError.message)
      setQr({ path, url: URL.createObjectURL(file) })
    } finally {
      setUploading(false)
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setSaved(false)
    run(() => savePayoutDetails({ accountName: String(form.get('accountName')), duitnowId: String(form.get('duitnowId')), qrPath: qr.path }), () => {
      setSaved(true)
      if (initial?.qrPath && initial.qrPath !== qr.path) void createClient().storage.from('payment-qr').remove([initial.qrPath])
    })
  }

  return (
    <form onSubmit={submit} className="mt-5 grid gap-5 sm:grid-cols-[auto_1fr]">
      <div className="w-40">
        <div className="grid aspect-square w-40 place-items-center overflow-hidden rounded-2xl border border-line bg-white text-[#5F6B62]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {qr.url ? <img src={qr.url} alt="Your DuitNow QR code" className="h-full w-full object-contain p-1" /> : <QrCode className="h-10 w-10" />}
        </div>
        <input ref={fileInput} type="file" accept={PHOTO_ACCEPT} aria-label="DuitNow QR image" className="sr-only" onChange={(event) => void upload(event.target.files?.[0])} />
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" disabled={uploading} onClick={() => fileInput.current?.click()} className={smallClass}>{uploading ? 'Adding…' : qr.path ? 'Change QR' : 'Add QR code'}</button>
          {qr.path && <button type="button" onClick={() => setQr({ path: null, url: null })} className={smallClass}>Remove</button>}
        </div>
      </div>
      <div className="space-y-4">
        <label className={labelClass}><span>Account name, as your bank shows it</span><input name="accountName" required minLength={2} maxLength={120} defaultValue={initial?.accountName} className={inputClass} /></label>
        <label className={labelClass}><span>DuitNow ID (mobile or business registration number)</span><input name="duitnowId" maxLength={40} defaultValue={initial?.duitnowId} className={inputClass} /></label>
        <p className="text-xs text-quiet">Do not use your IC number here. Guests will see what you enter.</p>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        {saved && !error && <p role="status" className="text-sm text-leaf">Payment details saved.</p>}
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={pending || uploading} className={primaryClass}>{pending ? 'Saving…' : 'Save details'}</button>
          {initial && <button type="button" disabled={pending} onClick={() => { if (window.confirm('Remove your payment details? Guests with an open payment will no longer see them.')) run(removePayoutDetails) }} className={outlineClass}>Remove details</button>}
        </div>
      </div>
    </form>
  )
}
