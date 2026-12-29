import { Suspense } from 'react'
import Link from 'next/link'
import { AuthShell } from '@/components/auth-shell'
import { LoginForm } from './login-form'

type SearchParams = Promise<{ next?: string }>

export default function LoginPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <AuthShell title="Welcome back" detail="Log in to book or manage your Malaysian travel experiences.">
        <Suspense fallback={<div className="skeleton h-72" />}>
          <LoginFormForNextPath searchParams={searchParams} />
        </Suspense>

        <p className="text-center text-sm text-muted-foreground">
          Don&apos;t have an account?{' '}
          <Link href="/auth/signup" className="font-medium text-foreground underline underline-offset-4">
            Sign up
          </Link>
        </p>
    </AuthShell>
  )
}

async function LoginFormForNextPath({ searchParams }: { searchParams: SearchParams }) {
  const { next } = await searchParams
  return <LoginForm nextPath={next?.startsWith('/') && !next.startsWith('//') ? next : '/onboarding'} />
}
