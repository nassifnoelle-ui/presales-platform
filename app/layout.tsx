import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Emaratech — Pre-sales AI Agent',
  description: 'Governed pricing and pre-sales intelligence platform',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
