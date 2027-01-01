'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Plus, Search, Mic, Sparkles, FileText, X } from 'lucide-react';
import { SEED_FOLDERS, SEED_MEETINGS, type MeetingFolder, type MeetingRecord } from '@noiz/shared';
import { FolderCard } from '@/components/FolderCard';
import { FloatingNav } from '@/components/FloatingNav';

export default function SavedDashboardPage() {
  const [folders, setFolders] = useState<MeetingFolder[]>(SEED_FOLDERS);
  const [meetings, setMeetings] = useState<MeetingRecord[]>(SEED_MEETINGS);
  const [query, setQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<'ALL' | 'KROMO' | 'NGOKO' | 'INDO'>('ALL');
  const [selectedFolder, setSelectedFolder] = useState<string | null>(null);
  const [showNewModal, setShowNewModal] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');

  useEffect(() => {
    fetch('/api/meetings')
      .then((res) => res.json())
      .then((data) => {
        if (data?.ok) {
          if (Array.isArray(data.folders) && data.folders.length) setFolders(data.folders);
          if (Array.isArray(data.meetings) && data.meetings.length) setMeetings(data.meetings);
        }
      })
      .catch(() => {
        // Offline-first fallback uses SEED_FOLDERS & SEED_MEETINGS
      });
  }, []);

  const filteredFolders = useMemo(() => {
    return folders.filter((f) => {
      const matchQuery = f.name.toLowerCase().includes(query.trim().toLowerCase());
      const matchTag = activeFilter === 'ALL' || f.filterTag === activeFilter || f.filterTag === 'ALL';
      return matchQuery && matchTag;
    });
  }, [folders, query, activeFilter]);

  const handleAddFolder = () => {
    const name = newFolderName.trim();
    if (!name) return;
    const palette = [
      { color: '#FF6B9D', tab: '#E04D80', text: '#2B0D17' },
      { color: '#FFE66D', tab: '#F2C500', text: '#2B2300' },
      { color: '#FF8C42', tab: '#E56B1F', text: '#2E1300' },
      { color: '#4D96FF', tab: '#266ED6', text: '#0A1E3D' },
      { color: '#6BCB77', tab: '#3FA84E', text: '#0C2B14' },
    ];
    const pick = palette[folders.length % palette.length];
    setFolders((prev) => [
      ...prev,
      {
        id: name.toLowerCase().replace(/\s+/g, '-') + '-' + Date.now(),
        name,
        slug: name.toLowerCase().replace(/\s+/g, '-'),
        itemCount: 1,
        color: pick.color,
        tabColor: pick.tab,
        textColor: pick.text,
        badgeInitials: name.slice(0, 2).toUpperCase(),
        badgeBg: pick.text,
        badgeText: pick.color,
        filterTag: 'ALL',
        peekingCards: [{ title: name, subtitle: 'Folder baru', bg: '#FFFFFF' }],
      },
    ]);
    setNewFolderName('');
    setShowNewModal(false);
  };

  return (
    <main className="bg-grid-paper relative min-h-screen overflow-x-clip pb-36">
      {/* Subtle top-left brand pill */}
      <div className="mx-auto max-w-4xl px-5 pt-6 sm:px-8 sm:pt-8">
        <div className="mb-4 flex items-center justify-between">
          <Link
            href="/splash"
            className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-white/80 px-3 py-1.5 shadow-sm backdrop-blur transition hover:scale-[1.03]"
          >
            <img src="/assets/icon.png" alt="NOIZ" className="h-5 w-5 rounded-md object-cover" />
            <span className="font-display text-sm font-bold tracking-tight text-[#0A0A0A]">NOIZ</span>
            <span className="h-1 w-1 rounded-full bg-[#FF8C42]" />
            <span className="text-[11px] font-semibold text-black/55">3 Bahasa • Offline-First</span>
          </Link>

          <Link
            href="/record"
            className="inline-flex items-center gap-2 rounded-full bg-[#0A0A0A] px-4 py-2 text-xs font-bold text-white shadow-clay transition hover:scale-[1.03] active:scale-[0.98]"
          >
            <Mic className="h-3.5 w-3.5 text-[#6BCB77]" />
            Rekam Rapat
          </Link>
        </div>

        {/* Exact Reference Header: "Saved" chunky bold black + "9 folders" + beige "+" circle */}
        <header className="flex items-center justify-between gap-4">
          <h1 className="font-display text-[48px] font-bold leading-none tracking-[-0.03em] text-[#0A0A0A] sm:text-[58px]">
            Saved
          </h1>

          <div className="flex items-center gap-3">
            <span className="text-[17px] font-semibold text-[#0A0A0A]/80">
              {folders.length} folders
            </span>
            <button
              type="button"
              onClick={() => setShowNewModal(true)}
              aria-label="Tambah folder rapat"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-[#EFEBE1] text-[#0A0A0A] shadow-sm transition hover:scale-105 hover:bg-[#E5DFD0] active:scale-95"
            >
              <Plus className="h-5 w-5" strokeWidth={2.5} />
            </button>
          </div>
        </header>

        {/* Search bar + trilingual filter pills */}
        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
          <label className="relative flex flex-1 items-center">
            <Search className="pointer-events-none absolute left-4 h-4 w-4 text-black/40" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari folder, kerja, kuliah, komunitas, Kromo, Ngoko..."
              className="w-full rounded-full border border-black/[0.08] bg-white/90 py-3 pl-11 pr-4 text-sm font-medium text-[#0A0A0A] shadow-sm outline-none transition placeholder:text-black/40 focus:border-[#0A0A0A]/30 focus:ring-4 focus:ring-[#FFE66D]/45"
            />
          </label>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { key: 'ALL', label: 'Semua', bg: '#0A0A0A', fg: '#FFFFFF' },
                { key: 'KROMO', label: 'Kromo', bg: '#FF6B9D', fg: '#2B0D17' },
                { key: 'NGOKO', label: 'Ngoko', bg: '#FFE66D', fg: '#2B2300' },
                { key: 'INDO', label: 'Indo', bg: '#FF8C42', fg: '#2E1300' },
              ] as const
            ).map((chip) => {
              const isOn = activeFilter === chip.key;
              return (
                <button
                  key={chip.key}
                  type="button"
                  onClick={() => setActiveFilter(chip.key)}
                  className={`rounded-full px-3.5 py-2 text-xs font-extrabold transition ${
                    isOn
                      ? 'scale-[1.03] shadow-sm ring-2 ring-[#0A0A0A]'
                      : 'border border-black/10 bg-white/75 text-black/65 hover:bg-white'
                  }`}
                  style={isOn ? { backgroundColor: chip.bg, color: chip.fg } : undefined}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Colorful Scrapbook Folders Grid — 2 cols mobile (100% ref parity), 3 cols desktop */}
        <section
          aria-label="Grid folder notulensi"
          className="relative z-10 mt-6 grid grid-cols-2 gap-x-5 gap-y-6 sm:grid-cols-3 sm:gap-x-7 sm:gap-y-7"
        >
          {filteredFolders.map((folder) => (
            <FolderCard
              key={folder.id}
              folder={folder}
              active={selectedFolder === folder.id}
              onClick={() =>
                setSelectedFolder((prev) => (prev === folder.id ? null : folder.id))
              }
            />
          ))}
        </section>

        {/* Latest meetings quick strip when a folder is selected or overview */}
        <section className="relative z-10 mt-10">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-xl font-bold text-[#0A0A0A]">
              {selectedFolder
                ? `Isi folder: ${folders.find((f) => f.id === selectedFolder)?.name ?? ''}`
                : 'Notulen Terbaru'}
            </h2>
            <Link
              href="/result"
              className="inline-flex items-center gap-1 text-xs font-bold text-[#0A0A0A]/70 hover:text-[#0A0A0A]"
            >
              Lihat semua <Sparkles className="h-3.5 w-3.5 text-[#FF8C42]" />
            </Link>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {meetings.slice(0, 2).map((meeting) => (
              <Link
                key={meeting.id}
                href={`/result?id=${encodeURIComponent(meeting.id)}`}
                className="group flex flex-col justify-between rounded-3xl border border-black/[0.07] bg-white/95 p-5 shadow-clay transition hover:-translate-y-1"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFEBE1] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide text-[#0A0A0A]">
                      <FileText className="h-3 w-3" />
                      {meeting.duration}
                    </span>
                    <div className="flex items-center gap-1">
                      <span className="rounded-full bg-[#FF6B9D] px-2 py-0.5 text-[10px] font-extrabold text-[#2B0D17]">
                        {meeting.notulen.statistikBahasa.KROMO}K
                      </span>
                      <span className="rounded-full bg-[#FFE66D] px-2 py-0.5 text-[10px] font-extrabold text-[#2B2300]">
                        {meeting.notulen.statistikBahasa.NGOKO}N
                      </span>
                      <span className="rounded-full bg-[#FF8C42] px-2 py-0.5 text-[10px] font-extrabold text-[#2E1300]">
                        {meeting.notulen.statistikBahasa.INDO}I
                      </span>
                    </div>
                  </div>
                  <h3 className="mt-3 font-display text-lg font-bold leading-snug text-[#0A0A0A] group-hover:text-[#266ED6]">
                    {meeting.title}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-xs font-medium text-black/60">
                    {meeting.notulen.ringkasan}
                  </p>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-black/5 pt-3 text-[11px] font-semibold text-black/50">
                  <span>{meeting.date}</span>
                  <span className="rounded-full bg-[#6BCB77]/20 px-2.5 py-0.5 font-bold text-[#1D5B2A]">
                    {meeting.source === 'online-groq' ? 'Groq Whisper' : 'Whisper.cpp'}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Iconic climbing frog mascot peeking up right above the floating bottom nav — matching reference image 2! */}
        <div className="pointer-events-none relative z-20 -mb-20 mt-4 flex justify-center">
          <img
            src="/assets/frog-climbing.png"
            alt="Maskot Kodok NOIZ memanjat"
            className="animate-frog-peek sticker-drop h-[210px] w-auto object-contain sm:h-[260px]"
          />
        </div>
      </div>

      {/* Add Folder Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-3xl border border-black/10 bg-[#FEFAE0] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold text-[#0A0A0A]">Folder Baru</h2>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="rounded-full bg-white p-2 text-black/60 hover:text-black"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs font-medium text-black/60">
              Pisahkan rapat kerja, kuliah, komunitas, UMKM, atau organisasi dengan rapi.
            </p>
            <input
              type="text"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAddFolder()}
              placeholder="Contoh: Proyek Klien Q1 / Skripsi"
              className="mt-4 w-full rounded-2xl border border-black/15 bg-white px-4 py-3 text-sm font-semibold outline-none focus:border-[#0A0A0A]"
              autoFocus
            />
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="flex-1 rounded-2xl bg-[#EFEBE1] py-3 text-sm font-bold text-black/70"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleAddFolder}
                className="flex-1 rounded-2xl bg-[#0A0A0A] py-3 text-sm font-bold text-white"
              >
                Simpan Folder
              </button>
            </div>
          </div>
        </div>
      )}

      <FloatingNav />
    </main>
  );
}
