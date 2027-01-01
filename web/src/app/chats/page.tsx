'use client';

import { useState } from 'react';
import Link from 'next/link';
import { SlidersHorizontal } from 'lucide-react';
import { SEED_CHATS } from '@noiz/shared';
import { FloatingNav } from '@/components/FloatingNav';
import { ClayWormSticker } from '@/components/ClayWormSticker';
import { InitialBadge } from '@/components/InitialBadge';

export default function ChatsPage() {
  const [filter, setFilter] = useState<'ALL' | 'KROMO' | 'NGOKO' | 'INDO'>('ALL');

  const visibleChats = SEED_CHATS.filter((c) => {
    if (filter === 'ALL') return true;
    return c.langBadge === filter;
  });

  return (
    <main className="bg-grid-paper min-h-screen pb-32">
      <div className="mx-auto max-w-xl px-5 pt-7 sm:px-7 sm:pt-10">
        <header className="flex items-center justify-between">
          <h1 className="font-display text-[48px] font-bold leading-none tracking-[-0.03em] text-[#0A0A0A] sm:text-[58px]">
            Chats
          </h1>

          <div className="flex items-center gap-3">
            <span className="text-[16px] font-semibold text-[#0A0A0A]/80">
              {visibleChats.length} chats
            </span>
            <button
              type="button"
              onClick={() => {
                const order: Array<typeof filter> = ['ALL', 'KROMO', 'NGOKO', 'INDO'];
                setFilter(order[(order.indexOf(filter) + 1) % order.length]);
              }}
              aria-label="Filter bahasa obrolan"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-[#EFEBE1] text-[#0A0A0A] shadow-sm transition hover:scale-105"
            >
              <SlidersHorizontal className="h-4 w-4" strokeWidth={2.5} />
            </button>
          </div>
        </header>

        <p className="mt-2 text-xs font-semibold text-black/50">
          Profil memakai inisial otomatis (`P1`, `P2`, `P3`, `AI`). Nama asli bisa diganti saat{' '}
          <Link href="/result?tab=crosscheck" className="font-bold text-[#0A0A0A] underline">
            Mode Crosscheck
          </Link>
          .
        </p>

        {filter !== 'ALL' && (
          <div className="mt-3 flex items-center gap-2">
            <span className="rounded-full bg-[#0A0A0A] px-3 py-1 text-[11px] font-bold text-white">
              Filter: {filter}
            </span>
            <button
              type="button"
              onClick={() => setFilter('ALL')}
              className="text-xs font-bold text-black/55 underline"
            >
              Reset
            </button>
          </div>
        )}

        <section aria-label="Daftar obrolan per bahasa" className="mt-6 space-y-5">
          {visibleChats.map((chat) => (
            <Link
              key={chat.id}
              href={`/result?tab=crosscheck&id=${encodeURIComponent(chat.meetingId)}`}
              className={`chat-bubble-shape group relative flex items-center gap-4 px-5 py-5 transition-transform duration-200 hover:-translate-y-1 hover:scale-[1.01] sm:px-6 sm:py-6 ${
                chat.tailSide === 'right' ? 'chat-bubble-tail-right' : 'chat-bubble-tail-left'
              }`}
              style={{ backgroundColor: chat.color, color: chat.textColor }}
            >
              <InitialBadge
                name={chat.sender}
                initials={chat.initials}
                bg={chat.avatarBg}
                textColor={chat.avatarText}
                size="lg"
              />

              <div className="min-w-0 flex-1 pr-2">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <h2 className="font-display text-[19px] font-bold leading-tight tracking-tight">
                    {chat.sender}
                  </h2>
                  <span className="rounded-full bg-black/10 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider">
                    {chat.langBadge}
                  </span>
                  <span className="text-[11px] font-semibold opacity-60">{chat.time}</span>
                </div>
                <p className="mt-1 text-[13.5px] font-medium leading-[1.35] opacity-90 sm:text-[14.5px]">
                  {chat.message}
                </p>
              </div>

              {chat.unread && (
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#0A0A0A] text-[12px] font-extrabold text-white shadow-sm">
                  {chat.unread}
                </div>
              )}

              {chat.sticker === 'cassette' && (
                <img
                  src="/assets/sticker-cassette.png"
                  alt=""
                  className="sticker-drop pointer-events-none -mr-2 h-14 w-14 shrink-0 rotate-[12deg] object-contain sm:h-16 sm:w-16"
                />
              )}

              {chat.sticker === 'worm' && (
                <ClayWormSticker className="pointer-events-none absolute -bottom-5 left-1/2 h-11 w-24 -translate-x-1/2" />
              )}

              {chat.sticker === 'frog' && (
                <img
                  src="/assets/frog-listening.png"
                  alt=""
                  className="sticker-drop pointer-events-none -mr-2 h-14 w-14 shrink-0 -rotate-[6deg] object-contain sm:h-16 sm:w-16"
                />
              )}
            </Link>
          ))}
        </section>
      </div>

      <FloatingNav />
    </main>
  );
}
