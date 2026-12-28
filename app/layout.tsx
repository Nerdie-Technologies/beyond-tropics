import type { Metadata } from 'next'
import { Fraunces, Work_Sans } from 'next/font/google'
import './globals.css'
import { GlassSurfaceProvider } from '@/components/liquid-glass'

const fraunces = Fraunces({
  subsets: ['latin'],
  variable: '--font-fraunces',
  weight: ['500', '600', '700'],
})

const workSans = Work_Sans({
  subsets: ['latin'],
  variable: '--font-work-sans',
  weight: ['400', '500', '600'],
})

export const metadata: Metadata = {
  title: 'Beyond Tropics',
  description: 'Book tours with verified local guides across Malaysia.',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${fraunces.variable} ${workSans.variable}`}>
      <body style={{ fontFamily: 'var(--font-work-sans)' }}>
        <GlassSurfaceProvider surface="hybrid">{children}</GlassSurfaceProvider>
      </body>
    </html>
  )
}
