'use client'

import { useRouter } from 'next/navigation'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { setRole } from './actions'
import { useTransition } from 'react'

export function RoleSelector() {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  function choose(role: 'tour_guide' | 'explorer' | 'agency') {
    startTransition(async () => {
      await setRole(role)
      router.push(role === 'tour_guide' ? '/onboarding/tour-guide' : role === 'agency' ? '/onboarding/agency' : '/onboarding/explorer')
    })
  }

  return (
    <div className="w-full max-w-2xl space-y-6 text-center">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">How will you use Beyond Tropics?</h1>
        <p className="text-sm text-muted-foreground">You can&apos;t switch roles later, so choose carefully.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card
          role="button"
          aria-disabled={isPending}
          onClick={() => !isPending && choose('explorer')}
          className="cursor-pointer text-left transition-colors hover:border-foreground/40"
        >
          <CardHeader>
            <CardTitle>I am an Explorer</CardTitle>
            <CardDescription>
              I want to discover and book guided tours around Malaysia.
            </CardDescription>
          </CardHeader>
        </Card>

        <Card
          role="button"
          aria-disabled={isPending}
          onClick={() => !isPending && choose('agency')}
          className="cursor-pointer text-left transition-colors hover:border-foreground/40"
        >
          <CardHeader>
            <CardTitle>I represent an agency</CardTitle>
            <CardDescription>
              I manage tour packages and coordinate local guides for travelers.
            </CardDescription>
          </CardHeader>
        </Card>

        <Card
          role="button"
          aria-disabled={isPending}
          onClick={() => !isPending && choose('tour_guide')}
          className="cursor-pointer text-left transition-colors hover:border-foreground/40"
        >
          <CardHeader>
            <CardTitle>I am a Tour Guide</CardTitle>
            <CardDescription>
              I want to list tour packages and host travelers.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    </div>
  )
}
