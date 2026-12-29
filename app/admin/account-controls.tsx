import { Ban, Check, PauseCircle, X } from 'lucide-react'
import type { AccountStatus } from '@/lib/supabase/database.types'
import { setAgencyApplicationStatus, setGuideVerificationStatus, setUserAccountStatus } from './actions'

export function StatusBadge({ status }: { status: AccountStatus }) {
  const styles = status === 'active' ? 'bg-good text-leaf' : status === 'suspended' ? 'bg-warn text-amber' : 'bg-bad text-danger'
  return <span className={`rounded-full px-2 py-1 text-xs font-medium capitalize ${styles}`}>{status}</span>
}

export function AccountControls({ userId, status }: { userId: string; status: AccountStatus }) {
  return <div className="flex flex-wrap gap-2">
    {status !== 'active' && <form action={setUserAccountStatus.bind(null, userId, 'active', '')}><button type="submit" className="h-9 border border-leaf/40 px-3 text-sm font-medium text-leaf hover:bg-good rounded-full press">Restore</button></form>}
    {status === 'active' && <form action={setUserAccountStatus.bind(null, userId, 'suspended', 'Suspended by an administrator')}><button type="submit" className="inline-flex h-9 items-center gap-1.5 border border-amber px-3 text-sm font-medium text-amber hover:bg-warn rounded-full press"><PauseCircle className="h-4 w-4" />Suspend</button></form>}
    {status !== 'banned' && <form action={setUserAccountStatus.bind(null, userId, 'banned', 'Banned by an administrator')}><button type="submit" className="inline-flex h-9 items-center gap-1.5 border border-danger px-3 text-sm font-medium text-danger hover:bg-bad rounded-full press"><Ban className="h-4 w-4" />Ban</button></form>}
  </div>
}

/** Approve and reject buttons for a guide or agency waiting for a decision. */
export function ReviewControls({ id, kind }: { id: string; kind: 'guide' | 'agency' }) {
  const approve = kind === 'guide' ? setGuideVerificationStatus.bind(null, id, 'verified') : setAgencyApplicationStatus.bind(null, id, 'approved')
  const reject = kind === 'guide' ? setGuideVerificationStatus.bind(null, id, 'rejected') : setAgencyApplicationStatus.bind(null, id, 'rejected')
  return <div className="flex flex-wrap gap-2">
    <form action={approve}><button type="submit" className="press inline-flex h-9 items-center gap-1.5 rounded-full bg-leaf-fill px-4 text-sm font-medium text-white hover:bg-leaf-hover"><Check className="h-4 w-4" />{kind === 'guide' ? 'Verify' : 'Approve'}</button></form>
    <form action={reject}><button type="submit" className="press inline-flex h-9 items-center gap-1.5 rounded-full border border-danger px-3 text-sm font-medium text-danger hover:bg-bad"><X className="h-4 w-4" />Reject</button></form>
  </div>
}
