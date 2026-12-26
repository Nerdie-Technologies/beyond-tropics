import Link from 'next/link'

export function SiteFooter() {
  return (
    <footer className="border-t border-[#2E7D5B]/40 bg-[#163A2E] text-[#F2ECD8]">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-3">
        <div>
          <p className="text-lg font-semibold" style={{ fontFamily: 'var(--font-fraunces)' }}>
            Beyond Tropics
          </p>
          <p className="mt-2 max-w-xs text-sm text-[#F2ECD8]/70">
            Book tours with verified local guides across Malaysia, or list your own.
          </p>
        </div>

        <div className="text-sm">
          <p className="font-medium text-[#F2ECD8]/90">For explorers</p>
          <ul className="mt-3 space-y-2 text-[#F2ECD8]/70">
            <li><Link href="/packages" className="hover:text-[#F2ECD8]">Explore tours</Link></li>
            <li><Link href="/auth/signup" className="hover:text-[#F2ECD8]">Create an account</Link></li>
          </ul>
        </div>

        <div className="text-sm">
          <p className="font-medium text-[#F2ECD8]/90">For tour guides</p>
          <ul className="mt-3 space-y-2 text-[#F2ECD8]/70">
            <li><Link href="/auth/signup" className="hover:text-[#F2ECD8]">List your tours</Link></li>
            <li><Link href="/auth/login" className="hover:text-[#F2ECD8]">Guide login</Link></li>
          </ul>
        </div>
      </div>

      <div className="border-t border-[#F2ECD8]/10 px-4 py-4 text-center text-xs text-[#F2ECD8]/50 sm:px-6">
        Prices shown in MYR (RM). © {new Date().getFullYear()} Beyond Tropics.
      </div>
    </footer>
  )
}
