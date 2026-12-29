import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import { LifeBuoy, MessagesSquare } from 'lucide-react'
import { InfoPage } from '@/components/info-page'
import { ContactForm } from './contact-form'

export const metadata: Metadata = {
  title: 'Contact · Beyond Tropics',
  description: 'Send the Beyond Tropics team a message about bookings, guiding, agencies, partnerships or your data.',
}

export default function ContactPage() {
  return (
    <InfoPage eyebrow="Contact" title="Talk to the Beyond Tropics team" intro="Questions about a trip, becoming a guide, registering an agency or working with us? Send a message and we will reply by email.">
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(16rem,1fr)]">
        <Suspense fallback={<div className="skeleton h-[28rem]" />}><ContactForm /></Suspense>
        <aside className="space-y-4">
          <div className="glass-panel p-5">
            <p className="flex items-center gap-2 font-medium text-ink"><MessagesSquare className="h-4 w-4 text-leaf" /> Already booked?</p>
            <p className="mt-2 text-sm text-soft">For questions about the plan for your tour, message your guide or agency directly from <Link href="/messages" className="text-leaf underline underline-offset-4">Messages</Link>. They can answer fastest.</p>
          </div>
          <div className="glass-panel p-5">
            <p className="flex items-center gap-2 font-medium text-ink"><LifeBuoy className="h-4 w-4 text-leaf" /> Quick answers</p>
            <p className="mt-2 text-sm text-soft">Many questions are answered on our <Link href="/support" className="text-leaf underline underline-offset-4">Support</Link> page, for explorers, guides and agencies.</p>
          </div>
        </aside>
      </div>
    </InfoPage>
  )
}
