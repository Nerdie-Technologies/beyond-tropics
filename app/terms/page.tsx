import type { Metadata } from 'next'
import Link from 'next/link'
import { InfoPage, InfoSection } from '@/components/info-page'

export const metadata: Metadata = {
  title: 'Terms of Use · Beyond Tropics',
  description: 'The rules for using Beyond Tropics as an explorer, a tour guide or an agency.',
}

export default function TermsPage() {
  return (
    <InfoPage eyebrow="Legal" title="Terms of Use" updated="29 December 2026" intro="These terms explain how Beyond Tropics works and what we expect from everyone who uses it: explorers, tour guides and agencies.">
      <InfoSection title="1. About Beyond Tropics">
        <p>Beyond Tropics is a platform that connects travellers (explorers) with licensed local tour guides and travel agencies in Malaysia. Guides and agencies list their own tours, rates and open dates. Explorers browse, send trip requests and book directly with them.</p>
        <p>Beyond Tropics is not the tour operator. The guide or agency that hosts a tour is responsible for running it, for its safety and for the information in its listing.</p>
      </InfoSection>

      <InfoSection title="2. Your account">
        <ul>
          <li>You must give accurate details when you sign up and keep them up to date.</li>
          <li>Keep your sign-in details private. You are responsible for what happens in your account.</li>
          <li>One person or business per account. Guides and agencies may not use an explorer account to host, and the other way round.</li>
          <li>We may suspend or close an account that breaks these terms, puts others at risk or misuses the platform.</li>
        </ul>
      </InfoSection>

      <InfoSection title="3. Explorers">
        <ul>
          <li>Read a tour’s details, price and group size before you send a booking request.</li>
          <li>A booking is confirmed only when the host accepts it. Any deposit, payment or cancellation terms are the ones shown for that booking.</li>
          <li>Treat guides, other guests and local communities with respect, and follow your host’s safety instructions.</li>
          <li>Reviews and trip stories must be honest and based on your own experience.</li>
        </ul>
      </InfoSection>

      <InfoSection title="4. Tour guides">
        <ul>
          <li>You must hold a valid Malaysian tourist guide (TG) licence for the work you offer, and keep it current.</li>
          <li>We check your licence before guests can book you. We may ask for proof again, and we may hide your profile if a licence lapses.</li>
          <li>Keep your rates and open dates accurate, and answer trip requests and messages promptly.</li>
          <li>You are responsible for the tours you lead, including any permits, insurance and safety measures they need.</li>
        </ul>
      </InfoSection>

      <InfoSection title="5. Agents and agencies">
        <ul>
          <li>Agencies must be properly registered to sell tours in Malaysia, and give true registration details.</li>
          <li>Tour packages and kampung trails must describe what guests actually get, with real prices and photos you have the right to use.</li>
          <li>When you assign a guide to a tour, that guide must be licensed for it.</li>
          <li>Your listings go live only after your agency is approved.</li>
        </ul>
      </InfoSection>

      <InfoSection title="6. Prices and payments">
        <p>Prices are shown in Malaysian ringgit (RM) and are set by each guide or agency. The total and any deposit for a booking are shown before you confirm it. Refunds and cancellations follow the terms agreed for that booking and applicable Malaysian consumer law.</p>
      </InfoSection>

      <InfoSection title="7. Content you share">
        <p>You keep ownership of the photos, reviews, stories and listings you post. You give Beyond Tropics permission to show them on the platform and to use them to promote it. Do not post anything that is false, unlawful, hateful, or that you do not have the right to share, including other people’s personal details or photos without their consent.</p>
      </InfoSection>

      <InfoSection title="8. What you may not do">
        <ul>
          <li>Use the platform to arrange bookings privately to avoid it after meeting through it.</li>
          <li>Pretend to be someone else, or list a service you are not licensed to provide.</li>
          <li>Send spam, scrape the site, or try to break into accounts or systems.</li>
        </ul>
      </InfoSection>

      <InfoSection title="9. Liability">
        <p>We work to keep the platform accurate and available, but we cannot promise it will always be free of errors or interruptions. To the extent the law allows, Beyond Tropics is not liable for the acts of guides, agencies or guests, or for loss arising from a tour. Nothing in these terms limits rights you have under Malaysian law that cannot be excluded.</p>
      </InfoSection>

      <InfoSection title="10. Changes and contact">
        <p>We may update these terms as the platform grows. When we make important changes, we will show the new date at the top of this page and tell account holders. These terms are governed by the laws of Malaysia.</p>
        <p>Questions? <Link href="/contact">Contact us</Link> or visit <Link href="/support">Support</Link>. See also our <Link href="/privacy">Privacy Policy</Link>.</p>
      </InfoSection>
    </InfoPage>
  )
}
