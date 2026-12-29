import type { Metadata, Viewport } from 'next'
import { Fraunces, Work_Sans } from 'next/font/google'
import './globals.css'
import { MotionProvider } from '@/components/motion-provider'
import { ThemeSync } from '@/components/theme-sync'
import { THEME_SCRIPT } from '@/lib/theme'

const fraunces = Fraunces({ subsets: ['latin'], variable: '--font-fraunces' })
const workSans = Work_Sans({ subsets: ['latin'], variable: '--font-work-sans' })

export const metadata: Metadata = {
  title: 'Beyond Tropics',
  description: 'Book tours with verified local guides across Malaysia.',
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F2ECD8' },
    { media: '(prefers-color-scheme: dark)', color: '#0D1512' },
  ],
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${fraunces.variable} ${workSans.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body style={{ fontFamily: 'var(--font-work-sans)' }}>
        <ThemeSync />
        <MotionProvider>{children}</MotionProvider>
      </body>
    </html>
  )
}
