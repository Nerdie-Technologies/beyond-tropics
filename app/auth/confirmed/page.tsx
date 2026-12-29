import Link from 'next/link'
import { Suspense } from 'react'
import { CircleCheck, MailWarning } from 'lucide-react'
import { getViewer, getViewerProfile } from '@/lib/supabase/session'
import { landingHref } from '@/lib/account'
import { ContinueSoon } from './continue-soon'
import { ResendForm } from './resend-form'

export const metadata = { title: 'Email confirmation · Beyond Tropics' }

type SearchParams = Promise<{ result?: string }>

export default function EmailConfirmedPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-4 text-body">
      <section className="glass-panel w-full max-w-md px-7 py-10 text-center">
        <Suspense fallback={<div role="status" aria-label="Checking your link" className="skeleton h-48" />}>
          <Result searchParams={searchParams} />
        </Suspense>
      </section>
    </main>
  )
}

async function Result({ searchParams }: { searchParams: SearchParams }) {
  const [{ result }, viewer, profile] = await Promise.all([searchParams, getViewer(), getViewerProfile()])

  if (viewer) {
    // New accounts pick a role first; onboarding then leads on from there.
    const href = profile?.role ? landingHref(profile.role) : '/onboarding'
    return (
      <>
        <CircleCheck className="mx-auto h-12 w-12 text-leaf" />
        <Title>Your email is confirmed</Title>
        <p className="mt-3 text-sm text-soft">{profile?.role ? 'Taking you to your profile…' : 'Next, tell us how you will use Beyond Tropics to finish your profile.'}</p>
        <ContinueSoon href={href} label={profile?.role ? 'Go to my profile' : 'Set up my profile'} />
      </>
    )
  }

  if (result === 'log-in') {
    return (
      <>
        <CircleCheck className="mx-auto h-12 w-12 text-leaf" />
        <Title>Your email is confirmed</Title>
        <p className="mt-3 text-sm text-soft">Log in on this device to continue to your profile.</p>
        <Link href="/auth/login" className="press mt-6 inline-flex h-11 items-center rounded-full bg-brand px-6 text-sm font-medium text-white hover:bg-brand-hover">Log in</Link>
      </>
    )
  }

  return (
    <>
      <MailWarning className="mx-auto h-12 w-12 text-amber" />
      <Title>This link no longer works</Title>
      <p className="mt-3 text-sm text-soft">Confirmation links expire and can be used once. If you already confirmed your email, <Link href="/auth/login" className="font-medium text-leaf underline underline-offset-4">log in</Link>. Otherwise, get a new link:</p>
      <ResendForm />
    </>
  )
}

function Title({ children }: { children: string }) {
  return <h1 className="mt-4 text-2xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>{children}</h1>
}
