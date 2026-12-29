import { redirect } from 'next/navigation'
import { AppHeader } from '@/components/app-header'
import { getViewer } from '@/lib/supabase/session'
import { BadgeScanner } from './badge-scanner'

export const metadata = { title: 'Check your guide · Beyond Tropics' }

export default async function VerifyPage() {
  if (!(await getViewer())) redirect('/auth/login?next=%2Fverify')
  return (
    <div className="min-h-screen bg-canvas text-body">
      <AppHeader />
      <main className="mx-auto max-w-lg px-4 py-8 sm:px-6 lg:py-10">
        <h1 className="text-3xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Check your guide</h1>
        <p className="mt-2 text-sm text-quiet">Ask your guide to show their Beyond Tropics badge, then scan it. You will see who it belongs to and whether they are the guide on your trip.</p>
        <BadgeScanner />
      </main>
    </div>
  )
}
