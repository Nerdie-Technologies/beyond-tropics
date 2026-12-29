import { SetupShell } from '@/components/setup-shell'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { getViewer } from '@/lib/supabase/session'
import { ExplorerForm } from './explorer-form'

export const instant = false

export default async function ExplorerOnboardingPage() {
  await connection()
  const user = await getViewer()

  if (!user) redirect('/auth/login')

  return (
    <SetupShell title="Tell us about your trip" detail="This helps us recommend the right guides and packages.">
      <ExplorerForm email={user.email} />
    </SetupShell>
  )
}
