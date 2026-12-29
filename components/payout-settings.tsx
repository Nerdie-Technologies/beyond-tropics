import { PayoutForm } from '@/components/payout-form'
import { getHostApproval, getSupabase, getViewer } from '@/lib/supabase/session'

/** A host's own DuitNow details, on their profile page. */
export async function PayoutSettings() {
  const [supabase, viewer, approval] = await Promise.all([getSupabase(), getViewer(), getHostApproval()])
  if (!viewer) return null
  const { data: payout } = await supabase.from('host_payout_details').select('account_name, duitnow_id, qr_path').eq('host_id', viewer.id).maybeSingle()
  const { data: qr } = payout?.qr_path ? await supabase.storage.from('payment-qr').createSignedUrl(payout.qr_path, 3600) : { data: null }

  return (
    <section id="payout" aria-labelledby="payout-title" className="glass-panel mt-8 scroll-mt-24 p-6">
      <h2 id="payout-title" className="text-xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Getting paid</h2>
      <p className="mt-1 text-sm text-quiet">Guests pay you directly by DuitNow. They only see these details after you ask them for a payment.</p>
      {approval === 'approved'
        ? <PayoutForm key={`${payout?.qr_path}${payout?.account_name}`} initial={payout ? { accountName: payout.account_name, duitnowId: payout.duitnow_id, qrPath: payout.qr_path, qrUrl: qr?.signedUrl ?? null } : null} />
        : <p className="mt-4 text-sm text-body">You can add your DuitNow details once your account is approved.</p>}
    </section>
  )
}
