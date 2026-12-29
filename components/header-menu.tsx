import Link from 'next/link'
import { Settings } from 'lucide-react'
import { getMenuLinks } from '@/components/host-status'
import { iconButtonClass, type HeaderTone } from '@/components/icon-button'
import { MobileMenu } from '@/components/liquid-glass/mobile-menu'
import { NavLinks } from '@/components/nav-links-list'
import { NotificationBell } from '@/components/notification-bell'
import { SignOutButton } from '@/components/sign-out-button'
import { ThemeToggle } from '@/components/theme-toggle'
import { getViewer } from '@/lib/supabase/session'

/** The one menu every header uses, so items never change place between pages. */
export async function HeaderMenu({ tone }: { tone: HeaderTone }) {
  const [viewer, links] = await Promise.all([getViewer(), getMenuLinks()])
  const dark = tone === 'dark'

  return (
    <div className="flex items-center gap-1">
      <nav aria-label="Main" className={`mr-4 hidden items-center gap-6 text-sm xl:flex ${dark ? 'text-cream' : 'text-body'}`}>
        <NavLinks links={links} className={dark ? 'hover:text-white aria-[current]:text-white aria-[current]:underline aria-[current]:decoration-2 aria-[current]:underline-offset-8' : 'hover:text-leaf aria-[current]:text-leaf aria-[current]:underline aria-[current]:decoration-2 aria-[current]:underline-offset-8'} />
      </nav>
      {viewer ? (
        <>
          <NotificationBell tone={tone} />
          <Link href="/settings" aria-label="Settings" title="Settings" className={`hidden xl:grid ${iconButtonClass(tone)}`}><Settings className="h-5 w-5" /></Link>
          <SignOutButton className={`ml-2 hidden xl:inline-flex ${dark ? 'text-cream hover:text-white' : 'text-body/75 hover:text-ink'}`} />
        </>
      ) : (
        <>
          <ThemeToggle tone={tone} />
          <Link href="/auth/login" className={`mx-2 hidden text-sm font-medium sm:block ${dark ? 'text-cream hover:text-white' : 'text-body hover:text-leaf'}`}>Log in</Link>
          <Link href="/auth/signup" className="press whitespace-nowrap rounded-full bg-coral-fill px-4 py-2 text-sm font-medium text-white hover:bg-coral-hover">Sign up</Link>
        </>
      )}
      <MobileMenu signedIn={Boolean(viewer)} links={links} tone={tone} />
    </div>
  )
}
