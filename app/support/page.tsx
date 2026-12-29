import type { Metadata } from 'next'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { Building2, Compass, IdCard, ShieldCheck } from 'lucide-react'
import { InfoPage } from '@/components/info-page'

export const metadata: Metadata = {
  title: 'Support · Beyond Tropics',
  description: 'Answers for explorers, tour guides and agencies using Beyond Tropics.',
}

type Faq = { q: string; a: ReactNode }
type Group = { id: string; title: string; icon: typeof Compass; faqs: Faq[] }

const link = 'text-leaf underline underline-offset-4'

const GROUPS: Group[] = [
  {
    id: 'explorers',
    title: 'For explorers',
    icon: Compass,
    faqs: [
      { q: 'How do I book a tour?', a: <>Open a tour from <Link href="/packages" className={link}>Explore tours</Link> and choose Request booking. Pick a date and the number of guests, and send the request. The booking is confirmed once the guide or agency accepts it, and a group chat with your host opens in Messages.</> },
      { q: 'What is a trip request?', a: <>Tell local guides and agencies what you would like to do, when, and for how many people. They reply with their price, and you choose the offer you like. Start one from <Link href="/trips" className={link}>Plan a trip</Link>.</> },
      { q: 'How do I know a guide is genuine?', a: 'Every tour guide’s Malaysian tourist guide (TG) licence is checked before guests can book them, and agencies are reviewed before their tours go live. Look for the verified badge on a guide’s profile.' },
      { q: 'Can I find Muslim-friendly tours?', a: 'Yes. Tours marked Muslim-friendly include halal food and time to pray. You can filter for them when you explore tours.' },
      { q: 'How do I change or cancel a booking?', a: <>Message your host from <Link href="/messages" className={link}>Messages</Link> first. Each booking’s payment and cancellation terms are the ones shown for it. If you cannot sort it out with your host, <Link href="/contact?topic=booking" className={link}>contact us</Link>.</> },
    ],
  },
  {
    id: 'tour-guides',
    title: 'For tour guides',
    icon: IdCard,
    faqs: [
      { q: 'How do I become a guide on Beyond Tropics?', a: <><Link href="/auth/signup" className={link}>Create an account</Link>, choose tour guide, and add your TG licence number, languages and rates. Guests can book you once your licence has been verified.</> },
      { q: 'How long does verification take?', a: 'Our team checks each licence by hand. While you wait, finish your profile, rates and open dates so you are ready the moment you are approved. Your dashboard shows where your verification stands.' },
      { q: 'How do I get bookings?', a: 'Keep your open dates up to date so you appear in Guides free today, answer trip requests with your price, and accept requests from agencies that want you for their tours.' },
      { q: 'What is my guide badge?', a: 'Your badge is a digital card with a QR code that guests can scan to check you are a verified Beyond Tropics guide. Find it under My badge.' },
      { q: 'How do I get paid?', a: 'Add your payout details in your dashboard. Guests booked with you see them on their booking, so they can pay you directly.' },
    ],
  },
  {
    id: 'agencies',
    title: 'For agents & agencies',
    icon: Building2,
    faqs: [
      { q: 'How do I register my agency?', a: <><Link href="/auth/signup" className={link}>Create an account</Link>, choose agency, and add your business name and registration number. Our team reviews each agency before its tours go live.</> },
      { q: 'How do I add a tour package?', a: 'From your agency dashboard, choose Add package or Add kampung trail. Fill in the details, add photos (the first one becomes the cover), and publish it. You can pause, edit or delete a package at any time.' },
      { q: 'Can I work with local guides?', a: 'Yes. Your dashboard lists verified guides. Send a guide a request for a tour date, with your offered rate, and assign them to a booking once they accept.' },
      { q: 'Can my business appear in the local directory?', a: <>The <Link href="/directory" className={link}>local business directory</Link> is run by our team. <Link href="/contact?topic=partnership" className={link}>Contact us</Link> to be listed or featured.</> },
    ],
  },
  {
    id: 'account',
    title: 'Your account and safety',
    icon: ShieldCheck,
    faqs: [
      { q: 'I cannot sign in', a: <>Check that you are using the email address you signed up with, and look for our confirmation email in your spam folder. If you still cannot get in, <Link href="/contact" className={link}>contact us</Link>.</> },
      { q: 'My account was suspended', a: <>We suspend accounts that break our <Link href="/terms" className={link}>Terms of Use</Link> or put others at risk. If you think this is a mistake, <Link href="/contact" className={link}>send us a message</Link> and we will look into it.</> },
      { q: 'How do I report a problem with a guide, agency or guest?', a: <><Link href="/contact" className={link}>Contact us</Link> with the details and, if it is about a booking, which one. In an emergency, call 999 first.</> },
      { q: 'How is my data used?', a: <>Our <Link href="/privacy" className={link}>Privacy Policy</Link> explains what we collect and why, and how to ask for a copy or deletion of your data.</> },
    ],
  },
]

export default function SupportPage() {
  return (
    <InfoPage eyebrow="Support" title="How can we help?" intro="Answers to common questions from explorers, tour guides and agencies.">
      <nav aria-label="Support topics" className="flex flex-wrap gap-2">
        {GROUPS.map(({ id, title, icon: Icon }) => (
          <a key={id} href={`#${id}`} className="press inline-flex h-10 items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm text-body hover:border-leaf"><Icon className="h-4 w-4 text-leaf" />{title}</a>
        ))}
      </nav>

      <div className="mt-10 max-w-3xl space-y-12">
        {GROUPS.map(({ id, title, faqs }) => (
          <section key={id} id={id} className="scroll-mt-24">
            <h2 className="type-h2 text-ink">{title}</h2>
            <div className="mt-4 divide-y divide-line-soft rounded-3xl border border-line bg-surface">
              {faqs.map((faq) => (
                <details key={faq.q} className="group px-5 py-4">
                  <summary className="cursor-pointer list-none font-medium text-ink marker:hidden [&::-webkit-details-marker]:hidden">
                    <span className="flex items-center justify-between gap-4">{faq.q}<span aria-hidden="true" className="text-xl leading-none text-faint transition-transform group-open:rotate-45">+</span></span>
                  </summary>
                  <p className="mt-3 text-sm leading-7 text-soft">{faq.a}</p>
                </details>
              ))}
            </div>
          </section>
        ))}
      </div>

      <div className="glass-panel mt-12 flex max-w-3xl flex-col items-start gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="type-h3 text-ink">Still need help?</h2>
          <p className="mt-1 text-sm text-soft">Send us a message and our team will reply by email.</p>
        </div>
        <Link href="/contact" className="press rounded-full bg-brand px-6 py-3 font-medium text-cream hover:bg-brand-hover">Contact us</Link>
      </div>
    </InfoPage>
  )
}
