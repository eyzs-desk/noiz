'use client';

import Link from 'next/link';
import { SlidersHorizontal, Mic } from 'lucide-react';
import { TODAY_PREVIEW_ROWS } from '@noiz/shared';
import { FloatingNav } from '@/components/FloatingNav';

const TAG_STYLE = {
  KROMO: { bg: '#FF6B9D', fg: '#2B0D17', label: 'Kromo' },
  NGOKO: { bg: '#FFE66D', fg: '#2B2300', label: 'Ngoko' },
  INDO: { bg: '#FF8C42', fg: '#2E1300', label: 'Indo' },
} as const;

export default function TodayPage() {
  return (
    <main className="bg-dark-studio flex min-h-screen flex-col justify-between text-white">
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col pt-7 sm:pt-10">
        {/* Exact Reference Header: "Today" chunky white left + orange dot "• NOIZ" / "Jumat" right */}
        <header className="flex items-start justify-between px-6 sm:px-8">
          <h1 className="font-display text-[50px] font-bold leading-none tracking-[-0.03em] text-white sm:text-[60px]">
            Today
          </h1>
          <div className="pt-2 text-right leading-tight">
            <div className="flex items-center justify-end gap-1.5 text-[15px] font-bold text-[#FF8C42]">
              <span className="h-2.5 w-2.5 rounded-full bg-[#FF8C42]" />
              NOIZ
            </div>
            <p className="mt-0.5 text-[14px] font-medium text-white/50">Jumat, 1 Jan</p>
          </div>
        </header>

        {/* Expressive Hero Story Sentence with INLINE die-cut stickers — 100% Today reference parity! */}
        <section className="px-6 pt-6 pb-6 sm:px-8 sm:pt-8">
          <p className="text-[26px] font-medium leading-[1.36] tracking-[-0.02em] text-white/50 sm:text-[31px]">
            Hi! Dinten iki ono{' '}
            <strong className="font-bold text-white">meeting proyek</strong>{' '}
            <img
              src="/assets/sticker-notebook.png"
              alt="Stiker catatan rapat"
              className="sticker-drop mx-1 inline-block h-[40px] w-auto -translate-y-1 align-middle rotate-[7deg] sm:h-[44px]"
            />
            , rekam{' '}
            <img
              src="/assets/sticker-mic.png"
              alt="Stiker mikrofon NOIZ"
              className="sticker-drop mx-1 inline-block h-[44px] w-auto -translate-y-1 align-middle -rotate-[8deg] sm:h-[50px]"
            />{' '}
            <strong className="font-bold text-white">diskusi santai</strong>, lanjut{' '}
            <strong className="font-bold text-white">meetup tim</strong>{' '}
            <img
              src="/assets/sticker-scooter.png"
              alt="Stiker skuter vespa"
              className="sticker-drop mx-1 inline-block h-[36px] w-auto -translate-y-0.5 align-middle sm:h-[42px]"
            />{' '}
            lan{' '}
            <img
              src="/assets/sticker-esteh.png"
              alt="Stiker minuman santai"
              className="sticker-drop mx-1 inline-block h-[42px] w-auto -translate-y-1 align-middle rotate-[5deg] sm:h-[46px]"
            />{' '}
            <strong className="font-bold text-white">notulen rapi</strong> siap share.
          </p>

          {/* "Based on 3 chats" + stacked tiny circular avatars matching Today ref */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <span className="text-[13px] font-medium text-white/50">Based on 3 chats</span>
              <div className="flex -space-x-2">
                {['/assets/avatar-mbah-roo.jpg', '/assets/avatar-jordan.jpg', '/assets/avatar-molly.jpg'].map(
                  (src, idx) => (
                    <img
                      key={src}
                      src={src}
                      alt={`Peserta ${idx + 1}`}
                      className="h-6 w-6 rounded-full border-2 border-[#0A0A0A] object-cover"
                    />
                  )
                )}
              </div>
            </div>

            <Link
              href="/record"
              className="inline-flex items-center gap-2 rounded-full bg-[#2D6A4F] px-4 py-2 text-xs font-extrabold text-white shadow-lg ring-1 ring-white/15 transition hover:scale-105 hover:bg-[#3A8463]"
            >
              <Mic className="h-3.5 w-3.5" />
              Mulai Rekam
            </Link>
          </div>
        </section>

        {/* Bottom rounded-top cream sheet "From your chats:" matching Today reference! */}
        <section className="mt-auto rounded-t-[36px] bg-[#FAF8F2] px-6 pb-32 pt-6 text-[#0A0A0A] shadow-[0_-12px_40px_rgba(0,0,0,0.45)] sm:px-8">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="font-display text-[20px] font-bold tracking-tight text-[#0A0A0A]">
              From your chats:
            </h2>
            <Link
              href="/chats"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#EFEBE1] px-3 py-1.5 text-[12px] font-bold text-[#0A0A0A]/80 transition hover:bg-[#E5DFD0]"
            >
              3 chats
              <SlidersHorizontal className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="space-y-4">
            {TODAY_PREVIEW_ROWS.map((row) => {
              const badge = TAG_STYLE[row.tag];
              return (
                <Link
                  key={row.id}
                  href="/chats"
                  className="group flex items-center gap-3.5 rounded-3xl p-2 transition hover:bg-[#EFEBE1]/60"
                >
                  <img
                    src={row.avatar}
                    alt={row.sender}
                    className="h-12 w-12 shrink-0 rounded-full border-2 border-white object-cover shadow-sm"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="text-[13px] font-extrabold text-[#0A0A0A]">{row.sender}</p>
                      <span
                        className="rounded-full px-2 py-0.5 text-[9px] font-extrabold uppercase"
                        style={{ backgroundColor: badge.bg, color: badge.fg }}
                      >
                        {badge.label}
                      </span>
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-black/60">
                      {row.prefix}
                      <strong className="font-bold text-[#0A0A0A]">{row.bold}</strong>
                      {row.suffix}
                    </p>
                  </div>
                  <img
                    src={row.sticker}
                    alt=""
                    className="sticker-drop h-12 w-12 shrink-0 object-contain group-hover:rotate-6"
                  />
                </Link>
              );
            })}
          </div>
        </section>
      </div>

      <FloatingNav dark />
    </main>
  );
}
