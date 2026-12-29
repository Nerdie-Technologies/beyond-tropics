import { Suspense } from 'react'
import Link from 'next/link'
import { LoginForm } from './login-form'

type SearchParams = Promise<{ next?: string }>

export default function LoginPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/30 px-4">
      <div className="w-full max-w-sm space-y-6">
        <div className="space-y-1 text-center">
          <h1 className="text-2xl font-semibold tracking-tight">Welcome back</h1>
          <p className="text-sm text-muted-foreground">
            Log in to book or manage your Malaysian travel experiences.
          </p>
        </div>

        <Suspense fallback={<div className="skeleton h-72" />}>
          <LoginFormForNextPath searchParams={searchParams} />
        </Suspense>

        <p className="text-center text-sm text-muted-foreground">
          Don&apos;t have an account?{' '}
          <Link href="/auth/signup" className="font-medium text-foreground underline underline-offset-4">
            Sign up
          </Link>
        </p>
      </div>
    </div>
  )
}

async function LoginFormForNextPath({ searchParams }: { searchParams: SearchParams }) {
  const { next } = await searchParams
  return <LoginForm nextPath={next?.startsWith('/') && !next.startsWith('//') ? next : '/onboarding'} />
}
