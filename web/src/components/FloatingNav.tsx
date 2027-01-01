'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CalendarDays, FolderHeart, Mic, MessageCircle, FileCheck2 } from 'lucide-react';

const NAV_ITEMS = [
  { href: '/today', label: 'Today', icon: CalendarDays },
  { href: '/', label: 'Saved', icon: FolderHeart },
  { href: '/record', label: 'Record', icon: Mic },
  { href: '/chats', label: 'Chats', icon: MessageCircle },
] as const;

export function FloatingNav({ dark = false }: { dark?: boolean }) {
  const pathname = usePathname();
  const onResult = pathname.startsWith('/result');

  return (
    <div className="no-print fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2.5 px-3">
      <nav
        aria-label="Navigasi utama NOIZ"
        className={`flex items-center gap-1 rounded-full px-2.5 py-2 shadow-nav transition-colors ${
          dark
            ? 'border border-white/15 bg-white/95 backdrop-blur-md'
            : 'border border-black/[0.06] bg-white/95 backdrop-blur-md'
        }`}
      >
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const isActive = href === '/' ? pathname === '/' : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              title={label}
              aria-label={label}
              className={`group relative flex h-11 items-center justify-center rounded-full px-4 transition-all duration-200 ${
                isActive
                  ? 'bg-[#0A0A0A] text-white shadow-md scale-[1.03]'
                  : 'text-[#8E8E93] hover:bg-[#EFEBE1] hover:text-[#0A0A0A]'
              }`}
            >
              <Icon className="h-5 w-5" strokeWidth={isActive ? 2.4 : 2} />
              <span className="ml-1.5 hidden text-xs font-bold sm:inline">{label}</span>
              {href === '/record' && !isActive && (
                <span className="absolute right-2.5 top-2 h-2 w-2 rounded-full bg-[#FF6B9D] ring-2 ring-white" />
              )}
            </Link>
          );
        })}
      </nav>

      {/* Initials/Result shortcut pill instead of random portrait photo */}
      <Link
        href="/result"
        title="Hasil & Crosscheck Notulen"
        className={`flex h-[56px] w-[56px] shrink-0 items-center justify-center rounded-full border-[3px] font-display text-sm font-bold shadow-nav transition-transform hover:scale-105 ${
          onResult
            ? 'border-[#0A0A0A] bg-[#0A0A0A] text-[#FFE66D]'
            : 'border-white bg-[#FFE66D] text-[#2B2300]'
        }`}
      >
        <FileCheck2 className="h-5 w-5" strokeWidth={2.4} />
        <span className="sr-only">Hasil &amp; Crosscheck Notulen</span>
      </Link>
    </div>
  );
}
