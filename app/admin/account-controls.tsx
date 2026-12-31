import { Ban, Check, PauseCircle, Star, Undo2, X } from 'lucide-react'
import type { AccountStatus } from '@/lib/supabase/database.types'
import { setAgencyApplicationStatus, setFeaturedUntil, setGuideVerificationStatus, setPackageFeatured, setContactMessageHandled, setStoryHidden, setUserAccountStatus, undoJobCorrection } from './actions'

export function StatusBadge({ status }: { status: AccountStatus }) {
  const styles = status === 'active' ? 'bg-good text-leaf' : status === 'suspended' ? 'bg-warn text-amber' : 'bg-bad text-danger'
  return <span className={`rounded-full px-2 py-1 text-xs font-medium capitalize ${styles}`}>{status}</span>
}

export function AccountControls({ userId, status }: { userId: string; status: AccountStatus }) {
  return <div className="flex flex-wrap gap-2">
    {status !== 'active' && <form action={setUserAccountStatus.bind(null, userId, 'active', '')}><button type="submit" className="h-10 border border-leaf/40 px-4 text-sm font-medium text-leaf hover:bg-good rounded-full press">Restore</button></form>}
    {status === 'active' && <form action={setUserAccountStatus.bind(null, userId, 'suspended', 'Suspended by an administrator')}><button type="submit" className="inline-flex h-10 items-center gap-2 border border-amber px-4 text-sm font-medium text-amber hover:bg-warn rounded-full press"><PauseCircle className="h-4 w-4" />Suspend</button></form>}
    {status !== 'banned' && <form action={setUserAccountStatus.bind(null, userId, 'banned', 'Banned by an administrator')}><button type="submit" className="inline-flex h-10 items-center gap-2 border border-danger px-4 text-sm font-medium text-danger hover:bg-bad rounded-full press"><Ban className="h-4 w-4" />Ban</button></form>}
  </div>
}

/** Approve and reject buttons for a guide or agency waiting for a decision. */
export function ReviewControls({ id, kind }: { id: string; kind: 'guide' | 'agency' }) {
  const approve = kind === 'guide' ? setGuideVerificationStatus.bind(null, id, 'verified') : setAgencyApplicationStatus.bind(null, id, 'approved')
  const reject = kind === 'guide' ? setGuideVerificationStatus.bind(null, id, 'rejected') : setAgencyApplicationStatus.bind(null, id, 'rejected')
  return <div className="flex flex-wrap gap-2">
    <form action={approve}><button type="submit" className="press inline-flex h-10 items-center gap-2 rounded-full bg-leaf-fill px-4 text-sm font-medium text-white hover:bg-leaf-hover"><Check className="h-4 w-4" />{kind === 'guide' ? 'Verify' : 'Approve'}</button></form>
    <form action={reject}><button type="submit" className="press inline-flex h-10 items-center gap-2 rounded-full border border-danger px-4 text-sm font-medium text-danger hover:bg-bad"><X className="h-4 w-4" />Reject</button></form>
  </div>
}

export function StoryControls({ id, hidden }: { id: string; hidden: boolean }) {
  return <form action={setStoryHidden.bind(null, id, !hidden)}><button type="submit" className={`press h-10 rounded-full border px-4 text-sm font-medium ${hidden ? 'border-leaf/40 text-leaf hover:bg-good' : 'border-danger text-danger hover:bg-bad'}`}>{hidden ? 'Show again' : 'Hide story'}</button></form>
}

/** Replies by email and marks a Contact page message as dealt with. */
export function ContactControls({ id, handled, email }: { id: string; handled: boolean; email: string }) {
  const button = 'press inline-flex h-10 items-center rounded-full border px-4 text-sm font-medium'
  return <>
    <a href={`mailto:${email}`} className={`${button} border-line text-body hover:bg-inset`}>Reply by email</a>
    <form action={setContactMessageHandled.bind(null, id, !handled)}><button type="submit" className={`${button} ${handled ? 'border-line text-body hover:bg-inset' : 'border-leaf/40 text-leaf hover:bg-good'}`}>{handled ? 'Mark as new' : 'Mark handled'}</button></form>
  </>
}

/** Chooses a tour for the home page and, once chosen, until when. */
export function FeatureControls({ id, title, published, featured }: { id: string; title: string; published: boolean; featured: { until: string | null } | null }) {
  const button = 'press inline-flex h-10 items-center gap-2 rounded-full border px-4 text-sm font-medium'
  if (!featured) {
    if (!published) return null
    return <form action={setPackageFeatured.bind(null, id, true)}><button type="submit" aria-label={`Make ${title} featured`} className={`${button} border-leaf/40 text-leaf hover:bg-good`}><Star className="h-4 w-4" />Make featured</button></form>
  }
  return <>
    <form key={featured.until} action={setFeaturedUntil.bind(null, id)} className="flex items-center gap-2 text-sm text-quiet">
      <label className="flex items-center gap-2">Until <input name="until" type="date" defaultValue={featured.until ?? ''} aria-label={`Last day ${title} is featured`} className="h-10 rounded-xl border border-line bg-surface px-2 text-sm text-ink focus:border-leaf focus:outline-none" /></label>
      <button type="submit" aria-label={`Save last day for ${title}`} className={`${button} border-line text-body hover:bg-inset`}>Save</button>
    </form>
    <form action={setPackageFeatured.bind(null, id, false)}><button type="submit" aria-label={`Remove ${title} from featured`} className={`${button} border-danger text-danger hover:bg-bad`}>Remove</button></form>
  </>
}

/** Undoes a guide's correction, putting the job back to its earlier status. */
export function CorrectionControls({ id, undone }: { id: string; undone: boolean }) {
  if (undone) return null
  return <form action={undoJobCorrection.bind(null, id)}><button type="submit" className="press inline-flex h-10 items-center gap-2 rounded-full border border-line px-4 text-sm font-medium text-body hover:bg-inset"><Undo2 className="h-4 w-4" />Undo correction</button></form>
}
