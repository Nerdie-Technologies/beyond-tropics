import type { Metadata } from 'next'
import Link from 'next/link'
import { InfoPage, InfoSection } from '@/components/info-page'

export const metadata: Metadata = {
  title: 'Privacy Policy · Beyond Tropics',
  description: 'What personal data Beyond Tropics collects, why, and the choices you have.',
}

export default function PrivacyPage() {
  return (
    <InfoPage eyebrow="Legal" title="Privacy Policy" updated="29 December 2026" intro="This policy explains what personal data we collect when you use Beyond Tropics, how we use it, and the choices you have. We handle personal data in line with Malaysia’s Personal Data Protection Act 2010.">
      <InfoSection title="1. What we collect">
        <ul>
          <li><strong>Account details:</strong> your name, email address, phone number, the kind of account you have, and your profile photo if you add one.</li>
          <li><strong>Trip preferences:</strong> for explorers, details you choose to share such as travel dates, group size, budget, dietary needs and whether you want Muslim-friendly tours.</li>
          <li><strong>Guide and agency details:</strong> licence and registration numbers, languages, rates, open dates, certifications and payout details you add.</li>
          <li><strong>Activity on the platform:</strong> trip requests, bookings, messages, reviews, trip stories, photos you upload and messages you send through our Contact page.</li>
          <li><strong>Technical data:</strong> sign-in cookies that keep you signed in, and basic logs that help us keep the service secure.</li>
        </ul>
      </InfoSection>

      <InfoSection title="2. Why we use it">
        <ul>
          <li>To run your account and show your profile and listings to the right people.</li>
          <li>To pass trip requests, bookings and messages between explorers, guides and agencies.</li>
          <li>To verify guides’ licences and approve agencies, so guests can trust who they book.</li>
          <li>To answer questions you send us, and to tell you about changes to your bookings or account.</li>
          <li>To keep the platform safe, prevent misuse and meet our legal obligations.</li>
        </ul>
      </InfoSection>

      <InfoSection title="3. Who can see it">
        <p>Public profiles and listings are visible to anyone. When you book or send a trip request, the guide or agency involved sees the details they need to host you. Payout details and licence documents are seen only by you and our administrators.</p>
        <p>We use trusted service providers to host the platform and store files. They process data only on our instructions. We do not sell your personal data.</p>
      </InfoSection>

      <InfoSection title="4. Photos">
        <p>Photos you add to your profile, tour packages, trip stories or listings are stored so that anyone with the link can view them. We remove location data from photos added to tour packages, trip stories, articles and directory listings. Only add photos you have the right to share, and ask before posting photos of other people.</p>
      </InfoSection>

      <InfoSection title="5. How long we keep it">
        <p>We keep your data while your account is open. When you ask us to close your account, we delete or anonymise your personal data, except where we must keep records of bookings and payments for legal or accounting reasons.</p>
      </InfoSection>

      <InfoSection title="6. Your choices and rights">
        <ul>
          <li>You can see and change most of your details from your profile at any time.</li>
          <li>You can ask us for a copy of your personal data, ask us to correct it, or ask us to close your account and delete it.</li>
          <li>You can withdraw consent for optional uses, such as marketing messages.</li>
        </ul>
        <p>To make a request, <Link href="/contact?topic=privacy">contact us</Link> and choose “Privacy and my data”.</p>
      </InfoSection>

      <InfoSection title="7. Children">
        <p>Beyond Tropics accounts are for adults. Children can join tours with a parent or guardian who books for them.</p>
      </InfoSection>

      <InfoSection title="8. Changes">
        <p>We may update this policy. The date at the top shows when it last changed, and we will tell account holders about important changes. See also our <Link href="/terms">Terms of Use</Link>.</p>
      </InfoSection>
    </InfoPage>
  )
}
