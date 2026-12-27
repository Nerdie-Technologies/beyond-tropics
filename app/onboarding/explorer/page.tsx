import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { ExplorerForm } from './explorer-form'

export const instant = false

export default async function ExplorerOnboardingPage() {
  await connection()
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect('/auth/login')

  return (
    <div className="flex min-h-screen items-start justify-center bg-muted/30 px-4 py-12">
      <div className="w-full max-w-xl space-y-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">Tell us about your trip</h1>
          <p className="text-sm text-muted-foreground">
            This helps us recommend the right guides and packages.
          </p>
        </div>
        <ExplorerForm email={user.email ?? ''} />
      </div>
    </div>
  )
}
