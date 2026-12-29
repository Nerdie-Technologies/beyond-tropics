import type { ReactNode } from 'react'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'

/** The shared layout for Terms, Privacy, Contact and Support. */
export function InfoPage({ eyebrow, title, intro, updated, children }: { eyebrow: string; title: string; intro?: ReactNode; updated?: string; children: ReactNode }) {
  return (
    <div className="min-h-screen bg-canvas text-body">
      <SiteHeader />
      <main className="page-shell min-h-[60vh] py-10 lg:py-16">
        <div className="max-w-3xl">
          <p className="type-eyebrow text-clay">{eyebrow}</p>
          <h1 className="type-h1 mt-2 text-ink">{title}</h1>
          {intro && <p className="type-lead mt-4 text-soft">{intro}</p>}
          {updated && <p className="mt-4 text-xs text-quiet">Last updated {updated}</p>}
        </div>
        <div className="mt-10">{children}</div>
      </main>
      <SiteFooter />
    </div>
  )
}

/** A numbered or plain section of a policy page. */
export function InfoSection({ id, title, children }: { id?: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="max-w-3xl scroll-mt-24 border-t border-line-soft py-8 first:border-t-0 first:pt-0">
      <h2 className="type-h3 text-ink">{title}</h2>
      <div className="mt-3 space-y-3 text-sm leading-7 text-soft [&_a]:text-leaf [&_a]:underline [&_a]:underline-offset-4 [&_li]:ml-5 [&_ul]:list-disc [&_ul]:space-y-1">{children}</div>
    </section>
  )
}
