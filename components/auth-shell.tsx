import Link from 'next/link'
import type { ReactNode } from 'react'
import { HeroScene } from '@/components/hero-scene'

/** Log in and sign up: the form beside full-height artwork on wide screens. */
export function AuthShell({ title, detail, children }: { title: string; detail: string; children?: ReactNode }) {
  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-forest text-cream lg:block">
        <HeroScene className="absolute inset-0 h-full w-full" />
        <div className="absolute inset-0 bg-linear-to-b from-forest/80 via-forest/20 to-transparent" />
        <div className="relative p-12 2xl:p-16">
          <Link href="/" className="type-h3">Beyond Tropics</Link>
          <p className="type-h1 mt-12 max-w-[16ch]">See Malaysia the way locals actually see it</p>
        </div>
      </div>
      <main className="flex flex-col items-center justify-center px-4 py-12 sm:px-6">
        <div className="w-full max-w-md space-y-8">
          <Link href="/" className="type-h3 block text-ink lg:hidden">Beyond Tropics</Link>
          <div>
            <h1 className="type-h1 text-ink">{title}</h1>
            <p className="mt-2 text-base text-soft">{detail}</p>
          </div>
          {children}
        </div>
      </main>
    </div>
  )
}
