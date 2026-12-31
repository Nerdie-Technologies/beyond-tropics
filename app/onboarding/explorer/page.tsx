import { SetupShell } from '@/components/setup-shell'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { getSupabase, getViewer } from '@/lib/supabase/session'
import { ExplorerForm } from './explorer-form'

export const instant = false

export default async function ExplorerOnboardingPage() {
  await connection()
  const user = await getViewer()

  if (!user) redirect('/auth/login')
  // Sign-up details are set once; support changes them after that.
  const { data: done } = await (await getSupabase()).from('explorers').select('id').eq('id', user.id).maybeSingle()
  if (done) redirect('/dashboard/explorer')

  return (
    <SetupShell title="Tell us about your trip" detail="This helps us recommend the right guides and packages.">
      <ExplorerForm email={user.email} />
    </SetupShell>
  )
}
