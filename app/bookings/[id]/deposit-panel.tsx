'use client'

import Link from 'next/link'
import { useState, type FormEvent } from 'react'
import { Check, Copy } from 'lucide-react'
import { inputClass, labelClass, outlineClass, primaryClass, smallClass } from '@/components/form-classes'
import { useRun } from '@/components/use-run'
import { formatDate, formatRinggit, type DepositStatus } from '@/lib/trip-types'
import { answerDeposit, requestDeposit, submitDeposit } from './actions'

type Deposit = { id: string; amount_rmy: number; due_date: string | null; note: string; status: DepositStatus; payer_reference: string | null; host_note: string; paid_at: string | null }
type Payout = { accountName: string; duitnowId: string; qrUrl: string | null }

/** Payments between the guest and the host. The platform never holds the money. */
export function DepositPanel({ bookingId, isHost, isOpen, hostKind, total, today, deposits, payout }: {
  bookingId: string
  isHost: boolean
  isOpen: boolean
  hostKind: 'agency' | 'guide'
  total: number
  today: string
  deposits: Deposit[]
  payout: Payout | null
}) {
  const current = deposits.find((deposit) => deposit.status === 'requested' || deposit.status === 'submitted')
  const paid = deposits.filter((deposit) => deposit.status === 'paid')
  const paidTotal = paid.reduce((sum, deposit) => sum + deposit.amount_rmy, 0)
  const left = Math.max(0, Math.round((total - paidTotal) * 100) / 100)

  return (
    <section id="payment" aria-labelledby="payment-title" className="glass-panel mt-6 scroll-mt-24">
      <div className="border-b border-line-soft px-5 py-4">
        <h2 id="payment-title" className="text-xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Payment</h2>
        <p className="mt-1 text-sm text-quiet">{paidTotal > 0 ? `${formatRinggit(paidTotal)} received of ${formatRinggit(total)}` : `${formatRinggit(total)} in total`}</p>
      </div>
      <div className="px-5 py-4">
        {paid.length > 0 && (
          <ul className="mb-4 space-y-2">
            {paid.map((deposit) => <li key={deposit.id} className="flex items-center gap-2 text-sm text-body"><Check className="h-4 w-4 shrink-0 text-leaf" /> {formatRinggit(deposit.amount_rmy)} received{deposit.paid_at && ` on ${formatDate(deposit.paid_at.slice(0, 10))}`}{deposit.payer_reference && ` · Reference ${deposit.payer_reference}`}</li>)}
          </ul>
        )}
        {current
          ? isHost ? <HostAnswer bookingId={bookingId} deposit={current} /> : <GuestPayment key={current.status} bookingId={bookingId} deposit={current} payout={payout} />
          : !isOpen || left === 0 ? (paid.length === 0 || left === 0) && <p className="text-sm text-quiet">{left === 0 ? 'Everything is paid.' : 'No payments were recorded here.'}</p>
            : isHost
              ? payout
                ? <RequestForm key={deposits.length} bookingId={bookingId} left={left} suggested={paidTotal > 0 ? left : Math.ceil(total * 0.3)} today={today} />
                : <p className="text-sm text-body">To ask for a deposit, <Link href={`/dashboard/${hostKind === 'agency' ? 'agency' : 'tour-guide'}/profile#payout`} className="font-medium text-leaf hover:underline">add your DuitNow details</Link> to your profile.</p>
              : <p className="text-sm text-quiet">Your host will ask here if they need a deposit. Agree on the rest in the group chat.</p>}
      </div>
    </section>
  )
}

function RequestForm({ bookingId, left, suggested, today }: { bookingId: string; left: number; suggested: number; today: string }) {
  const { run, error, pending } = useRun()
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    run(() => requestDeposit(bookingId, Number(form.get('amount')), String(form.get('dueDate')), String(form.get('note'))))
  }
  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      <label className={labelClass}><span>Amount (RM)</span><input name="amount" type="number" min="0.01" max={left} step="0.01" required defaultValue={Math.min(suggested, left)} className={inputClass} /></label>
      <label className={labelClass}><span>Pay by (optional)</span><input name="dueDate" type="date" min={today} className={inputClass} /></label>
      <label className={`${labelClass} sm:col-span-2`}><span>Note (optional)</span><input name="note" maxLength={300} placeholder="Deposit to hold the van and lunch" className={inputClass} /></label>
      {error && <p role="alert" className="text-sm text-danger sm:col-span-2">{error}</p>}
      <button type="submit" disabled={pending} className={`${primaryClass} justify-self-start sm:col-span-2`}>{pending ? 'Sending…' : 'Ask for payment'}</button>
    </form>
  )
}

function HostAnswer({ bookingId, deposit }: { bookingId: string; deposit: Deposit }) {
  const { run, error, pending } = useRun()
  const submitted = deposit.status === 'submitted'
  return (
    <div>
      <p className="text-sm font-medium text-ink">{submitted ? `Your guest says they paid ${formatRinggit(deposit.amount_rmy)}` : `Waiting for ${formatRinggit(deposit.amount_rmy)}`}</p>
      <p className="mt-1 text-sm text-soft">{submitted ? <>Reference <strong className="font-semibold text-ink">{deposit.payer_reference}</strong>. Check your bank account before you confirm.</> : deposit.due_date ? `Due ${formatDate(deposit.due_date)}` : 'Your guest has been asked to pay.'}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" disabled={pending} onClick={() => { if (submitted || window.confirm('Mark this as received?')) run(() => answerDeposit(bookingId, deposit.id, 'paid')) }} className={submitted ? primaryClass : outlineClass}>I received it</button>
        {submitted
          ? <button type="button" disabled={pending} onClick={() => run(() => answerDeposit(bookingId, deposit.id, 'requested', 'The payment has not arrived. Check the reference and try again.'))} className={outlineClass}>It has not arrived</button>
          : <button type="button" disabled={pending} onClick={() => run(() => answerDeposit(bookingId, deposit.id, 'cancelled'))} className={outlineClass}>Cancel request</button>}
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
    </div>
  )
}

function GuestPayment({ bookingId, deposit, payout }: { bookingId: string; deposit: Deposit; payout: Payout | null }) {
  const { run, error, pending } = useRun()
  const [editing, setEditing] = useState(deposit.status === 'requested')
  const [copied, setCopied] = useState(false)
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const reference = String(new FormData(event.currentTarget).get('reference'))
    run(() => submitDeposit(bookingId, deposit.id, reference), () => setEditing(false))
  }
  if (!editing) {
    return (
      <div className="text-sm text-body">
        <p className="font-medium text-ink">You told your host you paid {formatRinggit(deposit.amount_rmy)}</p>
        <p className="mt-1">Reference {deposit.payer_reference}. They will confirm once it arrives.</p>
        <button type="button" onClick={() => setEditing(true)} className="mt-2 font-medium text-leaf hover:underline">Correct the reference</button>
      </div>
    )
  }
  return (
    <div className="grid gap-6 sm:grid-cols-[auto_1fr]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {payout?.qrUrl && <img src={payout.qrUrl} alt={`DuitNow QR code for ${payout.accountName}`} className="mx-auto w-52 rounded-2xl border border-line bg-white p-2" />}
      <div className="min-w-0">
        {deposit.host_note && <p role="status" className="mb-3 rounded-xl bg-warn px-3 py-2 text-sm text-amber">{deposit.host_note}</p>}
        <p className="text-lg font-semibold text-ink">Pay {formatRinggit(deposit.amount_rmy)}</p>
        {deposit.due_date && <p className="mt-1 text-sm text-soft">Due {formatDate(deposit.due_date)}</p>}
        {deposit.note && <p className="mt-1 text-sm text-soft">{deposit.note}</p>}
        {payout ? (
          <>
            <p className="mt-3 text-sm text-body">{payout.qrUrl ? 'Scan the code in your banking app' : 'Use DuitNow transfer in your banking app'}, and check that the name shown is <strong className="font-semibold text-ink">{payout.accountName}</strong>.</p>
            {payout.duitnowId && <p className="mt-2 flex flex-wrap items-center gap-2 text-sm">DuitNow ID <strong className="font-semibold text-ink">{payout.duitnowId}</strong>
              <button type="button" onClick={() => void navigator.clipboard.writeText(payout.duitnowId).then(() => setCopied(true), () => {})} className={smallClass}><Copy className="h-3.5 w-3.5" /> {copied ? 'Copied' : 'Copy'}</button></p>}
          </>
        ) : <p className="mt-3 text-sm text-body">Your host has removed their payment details. Ask them in the group chat.</p>}
        <form onSubmit={submit} className="mt-4 space-y-3">
          <label className={labelClass}><span>Reference from your bank</span><input name="reference" required minLength={3} maxLength={60} defaultValue={deposit.payer_reference ?? ''} className={inputClass} /></label>
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          <button type="submit" disabled={pending} className={primaryClass}>{pending ? 'Sending…' : 'I have paid'}</button>
        </form>
        <p className="mt-3 text-xs text-quiet">You pay your host directly. Beyond Tropics does not hold or refund this money.</p>
      </div>
    </div>
  )
}
