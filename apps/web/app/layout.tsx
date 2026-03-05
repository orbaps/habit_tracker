import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Forge Habit OS',
  description: 'Premium habit tracker + project execution SaaS'
};

export const dynamic = "force-dynamic";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
