'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

const DELAY_MS = 2500

/** Moves on by itself after a moment, with a button for anyone in a hurry. */
export function ContinueSoon({ href, label }: { href: string; label: string }) {
  const router = useRouter()
  useEffect(() => {
    const timer = setTimeout(() => router.replace(href), DELAY_MS)
    return () => clearTimeout(timer)
  }, [router, href])
  return <Link href={href} replace className="press mt-6 inline-flex h-11 items-center rounded-full bg-brand px-6 text-sm font-medium text-white hover:bg-brand-hover">{label}</Link>
}
