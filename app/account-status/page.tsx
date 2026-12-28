import { ShieldAlert } from 'lucide-react'
import { SignOutButton } from '@/components/sign-out-button'

export const instant = false

export default async function AccountStatusPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams
  const banned = status === 'banned'
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F4F2EC] px-4 text-[#202B25]">
      <section className="max-w-lg border border-[#D5D2C7] bg-white px-7 py-8 text-center">
        <ShieldAlert className="mx-auto h-8 w-8 text-[#A34738]" />
        <h1 className="mt-4 text-2xl font-semibold text-[#163A2E]" style={{ fontFamily: 'var(--font-fraunces)' }}>{banned ? 'Account access disabled' : 'Account temporarily suspended'}</h1>
        <p className="mt-3 text-sm leading-6 text-[#5D685F]">Your Beyond Tropics account cannot access member features right now. Contact support if you believe this is a mistake.</p>
        <div className="mt-6 flex justify-center"><SignOutButton className="h-10 bg-[#163A2E] px-4 text-white hover:bg-[#27573F]" /></div>
      </section>
    </main>
  )
}
