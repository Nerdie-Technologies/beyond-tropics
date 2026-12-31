import { redirect } from 'next/navigation'
import { AppHeader } from '@/components/app-header'
import { ContactDetailsForm } from '@/components/contact-details-form'
import { getSupabase, getViewer, getViewerProfile } from '@/lib/supabase/session'
import { AppearanceSettings } from './appearance-settings'
import { MuslimFriendlySetting } from './muslim-friendly-setting'
import { NotificationSettings } from './notification-settings'
import { PasswordForm } from './password-form'

export const metadata = { title: 'Settings · Beyond Tropics' }

/** What the link in an email-change message came back with (see /auth/confirm). */
const EMAIL_RESULTS: Record<string, { tone: 'good' | 'warn'; text: string }> = {
  changed: { tone: 'good', text: 'Your email address has been changed. Sign in with the new address from now on.' },
  'other-link': { tone: 'warn', text: 'One link done. Open the link we sent to your other email address to finish the change.' },
  expired: { tone: 'warn', text: 'That link has expired or was already used. Ask for a new one below.' },
  'other-browser': { tone: 'warn', text: 'That link was opened in a different browser. If your address has not changed below, ask for a new link and open it here.' },
}

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ email?: string }> }) {
  const viewer = await getViewer()
  if (!viewer) redirect('/auth/login?next=%2Fsettings')
  const supabase = await getSupabase()
  const [profile, { data: { user } }, { email: emailResult }] = await Promise.all([getViewerProfile(), supabase.auth.getUser(), searchParams])
  const role = profile?.role ?? null
  const { data: explorer } = role === 'explorer' ? await supabase.from('explorers').select('muslim_friendly').eq('id', viewer.id).maybeSingle() : { data: null }
  const result = emailResult ? EMAIL_RESULTS[emailResult] : undefined

  return (
    <div className="min-h-screen text-body">
      <AppHeader />
      <main className="page-shell py-8 lg:py-10">
        <h1 className="type-h1 text-ink">Settings</h1>
        <p className="type-lead mt-2 text-soft">Signed in as {user?.email ?? viewer.email}</p>
        {result && <p role="status" className={`mt-4 rounded-2xl px-4 py-4 text-sm ${result.tone === 'good' ? 'bg-good text-leaf' : 'bg-warn text-amber'}`}>{result.text}</p>}

        <div className="mt-8 gap-6 lg:columns-2 2xl:columns-3">
        <Section id="contact" title="Email and phone" detail="The details you can change yourself.">
          <ContactDetailsForm email={user?.email ?? viewer.email} pendingEmail={user?.new_email ?? null} phone={profile?.phone ?? null} />
        </Section>
        <Section id="appearance" title="Appearance" detail="Saved on this device.">
          <AppearanceSettings />
        </Section>
        {explorer && <Section id="trips" title="Trips"><MuslimFriendlySetting initial={explorer.muslim_friendly} /></Section>}
        <Section id="notifications" title="Notifications" detail="Choose what appears under the bell. These follow your account.">
          <NotificationSettings initial={viewer.notificationPrefs} role={role} />
        </Section>
        <Section id="password" title="Password" detail="Changing it signs you out on your other devices.">
          <PasswordForm email={viewer.email} />
        </Section>
        </div>
      </main>
    </div>
  )
}

function Section({ id, title, detail, children }: { id: string; title: string; detail?: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="glass-panel mb-6 break-inside-avoid scroll-mt-24 p-4 sm:p-6">
      <h2 id={`${id}-title`} className="type-h3 text-ink">{title}</h2>
      {detail && <p className="mt-1 text-sm text-quiet">{detail}</p>}
      <div className="mt-6">{children}</div>
    </section>
  )
}
