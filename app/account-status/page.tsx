import { ShieldAlert } from 'lucide-react'
import { SignOutButton } from '@/components/sign-out-button'

export const instant = false

export default async function AccountStatusPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams
  const banned = status === 'banned'
  return (
    <main className="flex min-h-screen items-center justify-center px-4 text-body">
      <section className="max-w-xl glass-card px-8 py-8 text-center">
        <ShieldAlert className="mx-auto h-8 w-8 text-danger" />
        <h1 className="type-h2 mt-4 text-ink">{banned ? 'Account access disabled' : 'Account temporarily suspended'}</h1>
        <p className="mt-4 text-sm leading-6 text-soft">Your Beyond Tropics account cannot access member features right now. Contact support if you believe this is a mistake.</p>
        <div className="mt-6 flex justify-center"><SignOutButton className="h-10 bg-brand px-4 text-white hover:bg-brand-hover rounded-full press" /></div>
      </section>
    </main>
  )
}
