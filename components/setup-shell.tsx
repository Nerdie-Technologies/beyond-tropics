import type { ReactNode } from 'react'

/** First-time setup: the heading stays beside the form on wide screens. */
export function SetupShell({ title, detail, children }: { title: string; detail: string; children: ReactNode }) {
  return (
    <main className="page-shell grid min-h-svh content-start items-start gap-8 py-12 text-body lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-16 lg:py-24">
      <div className="lg:sticky lg:top-24">
        <h1 className="type-h1 text-ink">{title}</h1>
        <p className="type-lead mt-4 text-soft">{detail}</p>
      </div>
      {children}
    </main>
  )
}
