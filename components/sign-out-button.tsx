import { LogOut } from 'lucide-react'

export function SignOutButton({ className = '' }: { className?: string }) {
  return (
    <form action="/auth/logout" method="post" className="contents">
      <button type="submit" className={`items-center gap-1.5 text-sm ${/(^|\s)hidden/.test(className) ? '' : 'inline-flex'} ${className}`}>
        <LogOut className="h-4 w-4" /> Sign out
      </button>
    </form>
  )
}
