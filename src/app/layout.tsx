import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Trinity Leads — Live B2B Uniform & Apparel CRM',
  description: 'Live Malaysian B2B lead finder and WhatsApp CRM for Trinity Returns Sdn Bhd.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
