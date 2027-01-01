import type { Metadata } from 'next';
import { Fredoka, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';

const fredoka = Fredoka({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-display',
  display: 'swap',
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-sans',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'NOIZ — Notulensi Rapat Offline-First 3 Bahasa',
  description:
    'Aplikasi notulensi rapat serbaguna offline-first yang memahami Bahasa Indonesia, Jawa Ngoko, dan Jawa Kromo Alus — cocok untuk kerja, kuliah, komunitas, UMKM, maupun instansi.',
  icons: {
    icon: '/assets/favicon.png',
    apple: '/assets/icon.png',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={`${fredoka.variable} ${plusJakarta.variable}`}>
      <body className="font-sans antialiased selection:bg-[#FFE66D] selection:text-[#0A0A0A]">
        {children}
      </body>
    </html>
  );
}
