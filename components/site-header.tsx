import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { SignOutButton } from '@/components/sign-out-button'
import { MobileMenu } from '@/components/liquid-glass/mobile-menu'

const NAV_LINKS = [
  { href: '/packages', label: 'Explore tours' },
  { href: '/auth/signup', label: 'Become a guide' },
  { href: '/auth/signup', label: 'Register an agency' },
]

export async function SiteHeader() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { data: profile } = user ? await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle()
    : { data: null }

  return (
    <header className="border-b border-[#D9C79C]/60 bg-[#F2ECD8]/60 backdrop-blur-md sticky top-0 z-40">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2 text-[#163A2E]">
          <LogoMark />
          <span
            className="text-lg font-semibold tracking-tight"
            style={{ fontFamily: 'var(--font-fraunces)' }}
          >
            Beyond Tropics
          </span>
        </Link>

        <nav className="hidden items-center gap-6 text-sm text-[#1C2420] md:flex">
          {NAV_LINKS.map((link, i) => (
            <Link key={`${link.label}-${i}`} href={link.href} className="hover:text-[#2E7D5B]">
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          {user ? (
            <div className="hidden md:flex items-center gap-3">
              <Link href="/messages" className="text-sm font-medium text-[#1C2420]/75 hover:text-[#163A2E]">Messages</Link>
              {profile?.role === 'tour_guide' ? (
                <>
                  <Link href="/dashboard/tour-guide" className="rounded-md bg-[#163A2E] px-4 py-2 text-sm font-medium text-[#F2ECD8] hover:bg-[#2E7D5B]">Guide dashboard</Link>
                  <Link href="/dashboard/tour-guide/profile" className="text-sm font-medium text-[#1C2420]/75 hover:text-[#163A2E]">Profile</Link>
                </>
              ) : profile?.role === 'agency' ? (
                <>
                  <Link href="/dashboard/agency" className="rounded-md bg-[#163A2E] px-4 py-2 text-sm font-medium text-[#F2ECD8] hover:bg-[#2E7D5B]">Agency dashboard</Link>
                  <Link href="/dashboard/agency/profile" className="text-sm font-medium text-[#1C2420]/75 hover:text-[#163A2E]">Profile</Link>
                </>
              ) : profile?.role === 'explorer' ? (
                <>
                  <Link href="/dashboard/explorer" className="rounded-md bg-[#163A2E] px-4 py-2 text-sm font-medium text-[#F2ECD8] hover:bg-[#2E7D5B]">Explorer dashboard</Link>
                  <Link href="/dashboard/explorer/profile" className="text-sm font-medium text-[#1C2420]/75 hover:text-[#163A2E]">Profile</Link>
                </>
              ) : (
                <Link href="/onboarding" className="rounded-md bg-[#163A2E] px-4 py-2 text-sm font-medium text-[#F2ECD8] hover:bg-[#2E7D5B]">My account</Link>
              )}
              <SignOutButton className="text-[#1C2420]/75 hover:text-[#163A2E]" />
            </div>
          ) : (
            <>
              <Link href="/auth/login" className="hidden text-sm font-medium text-[#1C2420] hover:text-[#2E7D5B] sm:block">Log in</Link>
              <Link
                href="/auth/signup"
                className="rounded-md bg-[#F0624A] px-4 py-2 text-sm font-medium text-white hover:bg-[#d8543e]"
              >
                Sign up
              </Link>
            </>
          )}
          <MobileMenu user={user} profile={profile} />
        </div>
      </div>
    </header>
  )
}

function LogoMark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      <path
        d="M14 25C12 19 8 15 2 13C9 13 13 15 15 19C14 13 15 8 20 4C17 9 16 14 17 18C20 13 24 11 27 12C22 14 19 17 18 21C16 23.5 15 24.5 14 25Z"
        fill="#2E7D5B"
      />
    </svg>
  )
}
