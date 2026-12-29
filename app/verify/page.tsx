import { redirect } from 'next/navigation'
import { AppHeader } from '@/components/app-header'
import { getViewer } from '@/lib/supabase/session'
import { BadgeScanner } from './badge-scanner'

export const metadata = { title: 'Check your guide · Beyond Tropics' }

export default async function VerifyPage() {
  if (!(await getViewer())) redirect('/auth/login?next=%2Fverify')
  return (
    <div className="min-h-screen text-body">
      <AppHeader />
      <main className="page-shell grid items-start gap-8 py-8 lg:grid-cols-2 lg:gap-16 lg:py-12">
        <div>
        <h1 className="type-h1 text-ink">Check your guide</h1>
        <p className="type-lead mt-4 text-soft">Ask your guide to show their Beyond Tropics badge, then scan it. You will see who it belongs to and whether they are the guide on your trip.</p>
        </div>
        <BadgeScanner />
      </main>
    </div>
  )
}
