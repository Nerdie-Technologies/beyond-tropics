'use client'

import { startTransition, useActionState, useState, useTransition, type FormEvent } from 'react'
import { formatPrice } from '@/lib/guide-rates'
import { sendOffer, withdrawOffer, type OfferState } from './actions'

export type OwnOffer = { id: string; price: number; message: string; status: 'pending' | 'accepted' | 'declined' | 'withdrawn' }

export function OfferForm({ requestId, title, offer }: { requestId: string; title: string; offer: OwnOffer | null }) {
  const [editing, setEditing] = useState(false)
  const [withdrawError, setWithdrawError] = useState('')
  const [withdrawing, startWithdrawing] = useTransition()
  const [state, submit, isPending] = useActionState(async (previous: OfferState, formData: FormData) => {
    const result = await sendOffer(previous, formData)
    if (result.success) setEditing(false)
    return result
  }, {} as OfferState)

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    startTransition(() => submit(formData))
  }

  function withdraw(offerId: string) {
    if (!window.confirm('Withdraw this offer?')) return
    setWithdrawError('')
    startWithdrawing(async () => {
      const result = await withdrawOffer(offerId).catch(() => ({ error: 'The offer could not be withdrawn. Try again.' }))
      if (result.error) setWithdrawError(result.error)
    })
  }

  if (offer?.status === 'pending' && !editing) {
    return (
      <div className="mt-4 rounded-2xl bg-good px-4 py-3 text-sm">
        <p className="font-medium text-leaf">You offered {formatPrice(offer.price)}. Waiting for the guest.</p>
        {offer.message && <p className="mt-1 whitespace-pre-wrap text-soft">{offer.message}</p>}
        <div className="mt-2 flex gap-4">
          <button type="button" onClick={() => setEditing(true)} className="font-medium text-ink hover:underline">Change offer</button>
          <button type="button" disabled={withdrawing} onClick={() => withdraw(offer.id)} className="font-medium text-danger hover:underline disabled:opacity-50">Withdraw</button>
        </div>
        {withdrawError && <p role="alert" className="mt-2 text-danger">{withdrawError}</p>}
      </div>
    )
  }

  return (
    <form onSubmit={onSubmit} aria-label={`Offer for ${title}`} className="mt-4 grid gap-3 border-t border-line-soft pt-4 sm:grid-cols-[10rem_1fr]">
      <input type="hidden" name="requestId" value={requestId} />
      <label className="block text-xs font-medium text-soft">Total price (RM)<input name="price" type="number" required min="0.01" max="1000000" step="0.01" inputMode="decimal" defaultValue={offer?.price} className={inputClass} /></label>
      <label className="block text-xs font-medium text-soft">Message<textarea name="message" rows={2} maxLength={1000} defaultValue={offer?.message} placeholder="What is included, and why you are a good match" className={inputClass} /></label>
      {state.error && <p role="alert" className="text-sm text-danger sm:col-span-2">{state.error}</p>}
      <div className="flex gap-2 sm:col-span-2">
        <button type="submit" disabled={isPending} className="press h-10 rounded-full bg-brand px-5 text-sm font-medium text-white hover:bg-brand-hover disabled:opacity-50">{isPending ? 'Sending…' : editing ? 'Update offer' : 'Send offer'}</button>
        {editing && <button type="button" onClick={() => setEditing(false)} className="press h-10 rounded-full border border-line px-5 text-sm font-medium text-body hover:bg-inset">Cancel</button>}
      </div>
    </form>
  )
}

const inputClass = 'mt-1.5 block w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-faint focus:border-leaf focus:outline-none focus:ring-2 focus:ring-leaf/15'
