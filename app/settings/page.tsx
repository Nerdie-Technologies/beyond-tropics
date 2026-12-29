import { redirect } from 'next/navigation'
import { AppHeader } from '@/components/app-header'
import { getSupabase, getViewer, getViewerProfile } from '@/lib/supabase/session'
import { AppearanceSettings } from './appearance-settings'
import { MuslimFriendlySetting } from './muslim-friendly-setting'
import { NotificationSettings } from './notification-settings'
import { PasswordForm } from './password-form'

export const metadata = { title: 'Settings · Beyond Tropics' }

export default async function SettingsPage() {
  const viewer = await getViewer()
  if (!viewer) redirect('/auth/login?next=%2Fsettings')
  const role = (await getViewerProfile())?.role ?? null
  const { data: explorer } = role === 'explorer' ? await (await getSupabase()).from('explorers').select('muslim_friendly').eq('id', viewer.id).maybeSingle() : { data: null }

  return (
    <div className="min-h-screen bg-canvas text-body">
      <AppHeader />
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:py-10">
        <h1 className="text-3xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Settings</h1>
        <p className="mt-2 text-sm text-quiet">Signed in as {viewer.email}</p>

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
      </main>
    </div>
  )
}

function Section({ id, title, detail, children }: { id: string; title: string; detail?: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="glass-panel mt-6 scroll-mt-24 p-5 sm:p-6">
      <h2 id={`${id}-title`} className="text-xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>{title}</h2>
      {detail && <p className="mt-1 text-sm text-quiet">{detail}</p>}
      <div className="mt-5">{children}</div>
    </section>
  )
}
