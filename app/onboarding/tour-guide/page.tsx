import { SetupShell } from '@/components/setup-shell'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { getViewer } from '@/lib/supabase/session'
import { TourGuideForm } from './tour-guide-form'

export const instant = false

export default async function TourGuideOnboardingPage() {
  await connection()
  const user = await getViewer()

  if (!user) redirect('/auth/login')

  return (
    <SetupShell title="Tour Guide details" detail="We verify every guide's license before packages go live.">
      <TourGuideForm email={user.email} />
    </SetupShell>
  )
}
