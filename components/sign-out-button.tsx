'use client'

import { LogOut } from 'lucide-react'

export function SignOutButton({ className = '' }: { className?: string }) {
  return (
    <form action="/auth/logout" method="post">
      <button type="submit" className={`inline-flex items-center gap-1.5 text-sm ${className}`}>
        <LogOut className="h-4 w-4" /> Sign out
      </button>
    </form>
  )
}
