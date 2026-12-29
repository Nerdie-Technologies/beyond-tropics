import { redirect } from 'next/navigation'
import { AppHeader } from '@/components/app-header'
import { getViewer, getViewerProfile } from '@/lib/supabase/session'
import { AppearanceSettings } from './appearance-settings'
import { NotificationSettings } from './notification-settings'
import { PasswordForm } from './password-form'

export const metadata = { title: 'Settings · Beyond Tropics' }

const HOME: Record<string, string> = {
  explorer: '/dashboard/explorer',
  tour_guide: '/dashboard/tour-guide',
  agency: '/dashboard/agency',
  admin: '/admin',
}

export default async function SettingsPage() {
  const viewer = await getViewer()
  if (!viewer) redirect('/auth/login?next=%2Fsettings')
  const role = (await getViewerProfile())?.role ?? null

  return (
    <div className="min-h-screen bg-canvas text-body">
      <AppHeader role={role} width="sm" links={[{ href: HOME[role ?? ''] ?? '/onboarding', label: 'Dashboard' }, { href: '/messages', label: 'Messages' }]} />
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:py-10">
        <h1 className="text-3xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Settings</h1>
        <p className="mt-2 text-sm text-quiet">Signed in as {viewer.email}</p>

        <Section id="appearance" title="Appearance" detail="Saved on this device.">
          <AppearanceSettings />
        </Section>
        <Section id="notifications" title="Notifications" detail="Choose what appears under the bell. These follow your account.">
          <NotificationSettings initial={viewer.notificationPrefs} role={role} />
        </Section>
        <Section id="password" title="Password" detail={viewer.hasPassword ? 'Changing it signs you out on your other devices.' : undefined}>
          {viewer.hasPassword
            ? <PasswordForm email={viewer.email} />
            : <p className="text-sm text-soft">You sign in with Google or Apple, so there is no Beyond Tropics password to change.</p>}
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
