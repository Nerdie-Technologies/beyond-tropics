import { ContactDetailsForm } from '@/components/contact-details-form'
import { getSupabase, getViewerProfile } from '@/lib/supabase/session'

/** The profile page's "Email and phone" panel: the only details people change themselves. */
export async function ContactDetails() {
  const supabase = await getSupabase()
  const [{ data: { user } }, profile] = await Promise.all([supabase.auth.getUser(), getViewerProfile()])
  if (!user) return null
  return (
    <section id="contact" aria-labelledby="contact-title" className="glass-panel scroll-mt-24 p-6">
      <p className="type-eyebrow text-clay">Your contact details</p>
      <h2 id="contact-title" className="type-h3 mt-1 text-ink">Email and phone</h2>
      <div className="mt-6">
        <ContactDetailsForm email={user.email ?? ''} pendingEmail={user.new_email ?? null} phone={profile?.phone ?? null} />
      </div>
    </section>
  )
}
