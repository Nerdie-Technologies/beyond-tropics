import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { TourGuideForm } from './tour-guide-form'

export const instant = false

export default async function TourGuideOnboardingPage() {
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
          <h1 className="text-2xl font-semibold tracking-tight">Tour Guide details</h1>
          <p className="text-sm text-muted-foreground">
            We verify every guide&apos;s license before packages go live.
          </p>
        </div>
        <TourGuideForm email={user.email ?? ''} />
      </div>
    </div>
  )
}
