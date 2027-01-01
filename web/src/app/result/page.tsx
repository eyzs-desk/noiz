'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  Printer,
  Share2,
  FileText,
  Sparkles,
  Check,
  SlidersHorizontal,
} from 'lucide-react';
import {
  DEFAULT_KOP_SURAT,
  LANG_META,
  SEED_MEETINGS,
  type KopSuratConfig,
  type MeetingRecord,
  type NotulenTemplate,
} from '@noiz/shared';
import { FloatingNav } from '@/components/FloatingNav';

const AVATAR_MAP = {
  'mbah-roo': '/assets/avatar-mbah-roo.jpg',
  jordan: '/assets/avatar-jordan.jpg',
  dennis: '/assets/avatar-dennis.jpg',
  ai: '/assets/avatar-ai.jpg',
  molly: '/assets/avatar-molly.jpg',
} as const;

const TEMPLATE_LABELS: Record<NotulenTemplate, { label: string; badge: string; color: string; fg: string }> = {
  umum: { label: 'Umum / Kerja', badge: 'Ringkasan Rapat', color: '#FFE66D', fg: '#2B2300' },
  komunitas: { label: 'Komunitas', badge: 'Catatan Komunitas', color: '#4D96FF', fg: '#0A1E3D' },
  instansi: { label: 'Instansi / Kop Surat', badge: 'Notulen Resmi', color: '#6BCB77', fg: '#0C2B14' },
};

export default function ResultPage() {
  const [tab, setTab] = useState<'transkrip' | 'notulen'>('notulen');
  const [meeting, setMeeting] = useState<MeetingRecord>(SEED_MEETINGS[0]);
  const [copiedWa, setCopiedWa] = useState(false);
  const [showKopEditor, setShowKopEditor] = useState(false);

  const activeTemplate: NotulenTemplate = meeting.notulen.template ?? 'umum';
  const kop: KopSuratConfig = meeting.notulen.kopSurat ?? DEFAULT_KOP_SURAT;
  const tplMeta = TEMPLATE_LABELS[activeTemplate];

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem('noiz_last_meeting');
      if (saved) {
        const parsed = JSON.parse(saved) as MeetingRecord;
        if (parsed?.notulen && Array.isArray(parsed?.segments)) {
          setMeeting(parsed);
        }
      }
    } catch {
      // Keep default seed meeting
    }
  }, []);

  const setTemplate = (next: NotulenTemplate) => {
    setMeeting((prev) => ({
      ...prev,
      notulen: {
        ...prev.notulen,
        template: next,
        nomorSurat: next === 'instansi' ? prev.notulen.nomorSurat || '005 / 001 / 2027' : undefined,
      },
    }));
    if (next === 'instansi') {
      setShowKopEditor(true);
    }
  };

  const updateKopField = (key: keyof KopSuratConfig, value: string) => {
    setMeeting((prev) => ({
      ...prev,
      notulen: {
        ...prev.notulen,
        kopSurat: {
          ...(prev.notulen.kopSurat ?? DEFAULT_KOP_SURAT),
          [key]: value,
        },
      },
    }));
  };

  const toggleTodo = (id: string) => {
    setMeeting((prev) => ({
      ...prev,
      notulen: {
        ...prev.notulen,
        todoList: prev.notulen.todoList.map((t) =>
          t.id === id ? { ...t, done: !t.done } : t
        ),
      },
    }));
  };

  const handleShareWhatsApp = () => {
    const n = meeting.notulen;
    const headerTitle =
      activeTemplate === 'instansi' ? `*NOTULEN RESMI — ${kop.namaOrganisasi}*` : `*NOTULEN RAPAT — NOIZ*`;
    const msg = [
      headerTitle,
      `_${n.judul}_`,
      `Tanggal: ${n.tanggal}`,
      `Lokasi: ${n.lokasi}`,
      ``,
      `*Keputusan:*`,
      ...n.keputusan.map((k, i) => `${i + 1}. ${k}`),
      ``,
      `*To-Do List:*`,
      ...n.todoList.map((t) => `${t.done ? '✅' : '⬜'} ${t.task} (${t.owner})`),
      ``,
      `_Dibuat otomatis oleh NOIZ — noiz.vercel.app_`,
    ].join('\n');

    const waUrl = `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
    navigator.clipboard?.writeText(msg).catch(() => {});
    setCopiedWa(true);
    setTimeout(() => setCopiedWa(false), 2500);
  };

  return (
    <main className="bg-grid-paper min-h-screen pb-36">
      <div className="mx-auto max-w-2xl px-5 pt-7 sm:px-8 sm:pt-10">
        {/* Header */}
        <header className="no-print flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-[#EFEBE1] text-[#0A0A0A] shadow-sm transition hover:scale-105"
              aria-label="Kembali ke Saved"
            >
              <ArrowLeft className="h-5 w-5" />
            </Link>
            <div>
              <h1 className="font-display text-[30px] font-bold leading-none text-[#0A0A0A] sm:text-[36px]">
                Hasil Notulen
              </h1>
              <p className="mt-1 text-xs font-semibold text-black/55">
                {meeting.date} • {meeting.duration}
              </p>
            </div>
          </div>

          <img
            src="/assets/frog-listening.png"
            alt="Maskot Kodok NOIZ"
            className="sticker-drop h-12 w-12 object-contain"
          />
        </header>

        {/* Export Action Bar */}
        <div className="no-print mt-5 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => {
              setTab('notulen');
              setTimeout(() => window.print(), 100);
            }}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[#0A0A0A] px-5 py-3 text-xs font-extrabold text-white shadow-clay transition hover:scale-[1.02]"
          >
            <Printer className="h-4 w-4 text-[#FFE66D]" />
            {activeTemplate === 'instansi' ? 'PDF Kop Surat' : 'Export PDF'}
          </button>

          <button
            type="button"
            onClick={handleShareWhatsApp}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[#6BCB77] px-5 py-3 text-xs font-extrabold text-[#0C2B14] shadow-clay transition hover:scale-[1.02]"
          >
            {copiedWa ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
            {copiedWa ? 'Disalin & Buka WA!' : 'Share WhatsApp'}
          </button>
        </div>

        {/* Template Mode Switcher: Umum / Komunitas / Instansi (Custom Kop Surat) */}
        <div className="no-print mt-4 flex flex-wrap items-center justify-between gap-2 rounded-3xl border border-black/[0.08] bg-white/85 p-2 shadow-sm">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['umum', 'komunitas', 'instansi'] as const).map((tpl) => {
              const active = activeTemplate === tpl;
              return (
                <button
                  key={tpl}
                  type="button"
                  onClick={() => setTemplate(tpl)}
                  className={`rounded-full px-3.5 py-2 text-[11px] font-extrabold transition ${
                    active
                      ? 'bg-[#0A0A0A] text-white shadow-sm'
                      : 'text-black/60 hover:bg-[#EFEBE1]'
                  }`}
                >
                  {TEMPLATE_LABELS[tpl].label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setShowKopEditor((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#EFEBE1] px-3 py-1.5 text-[11px] font-bold text-[#0A0A0A] hover:bg-[#E5DFD0]"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            {showKopEditor ? 'Tutup Edit' : 'Edit Info'}
          </button>
        </div>

        {/* Optional Editable Header / Kop Surat Drawer */}
        {showKopEditor && (
          <div className="no-print mt-3 rounded-3xl border border-black/10 bg-[#FEFAE0] p-4 shadow-sm">
            <p className="text-xs font-extrabold text-[#0A0A0A]">
              Sesuaikan Judul, Lokasi, atau Kop Surat
            </p>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
              <input
                type="text"
                value={meeting.notulen.judul}
                onChange={(e) =>
                  setMeeting((prev) => ({
                    ...prev,
                    title: e.target.value,
                    notulen: { ...prev.notulen, judul: e.target.value },
                  }))
                }
                placeholder="Judul rapat"
                className="rounded-xl border border-black/15 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-[#0A0A0A]"
              />
              <input
                type="text"
                value={meeting.notulen.lokasi}
                onChange={(e) =>
                  setMeeting((prev) => ({
                    ...prev,
                    location: e.target.value,
                    notulen: { ...prev.notulen, lokasi: e.target.value },
                  }))
                }
                placeholder="Lokasi / link meeting"
                className="rounded-xl border border-black/15 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-[#0A0A0A]"
              />
              {activeTemplate === 'instansi' && (
                <>
                  <input
                    type="text"
                    value={kop.namaOrganisasi}
                    onChange={(e) => updateKopField('namaOrganisasi', e.target.value)}
                    placeholder="Nama Instansi / Perusahaan / Desa"
                    className="rounded-xl border border-black/15 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-[#0A0A0A]"
                  />
                  <input
                    type="text"
                    value={kop.subJudul}
                    onChange={(e) => updateKopField('subJudul', e.target.value)}
                    placeholder="Subjudul / Divisi / Kecamatan"
                    className="rounded-xl border border-black/15 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-[#0A0A0A]"
                  />
                  <input
                    type="text"
                    value={kop.alamat}
                    onChange={(e) => updateKopField('alamat', e.target.value)}
                    placeholder="Alamat & kontak"
                    className="rounded-xl border border-black/15 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-[#0A0A0A] sm:col-span-2"
                  />
                  <input
                    type="text"
                    value={kop.penandatanganLabel}
                    onChange={(e) => updateKopField('penandatanganLabel', e.target.value)}
                    placeholder="Jabatan penandatangan"
                    className="rounded-xl border border-black/15 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-[#0A0A0A]"
                  />
                  <input
                    type="text"
                    value={kop.notulisNama}
                    onChange={(e) => updateKopField('notulisNama', e.target.value)}
                    placeholder="Nama notulis"
                    className="rounded-xl border border-black/15 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-[#0A0A0A]"
                  />
                </>
              )}
            </div>
          </div>
        )}

        {/* 2 Tabs Switcher: Transkrip Asli | Notulen Rapi */}
        <div className="no-print mt-5 flex rounded-full border border-black/10 bg-white/90 p-1.5 shadow-sm">
          <button
            type="button"
            onClick={() => setTab('transkrip')}
            className={`flex flex-1 items-center justify-center gap-2 rounded-full py-3 text-xs font-extrabold transition sm:text-sm ${
              tab === 'transkrip'
                ? 'bg-[#0A0A0A] text-white shadow-sm'
                : 'text-black/55 hover:text-[#0A0A0A]'
            }`}
          >
            <FileText className="h-4 w-4" />
            Transkrip Asli
          </button>
          <button
            type="button"
            onClick={() => setTab('notulen')}
            className={`flex flex-1 items-center justify-center gap-2 rounded-full py-3 text-xs font-extrabold transition sm:text-sm ${
              tab === 'notulen'
                ? 'bg-[#0A0A0A] text-white shadow-sm'
                : 'text-black/55 hover:text-[#0A0A0A]'
            }`}
          >
            <Sparkles className="h-4 w-4 text-[#FFE66D]" />
            Notulen Rapi
          </button>
        </div>

        {/* TAB 1: Transkrip Asli */}
        {tab === 'transkrip' && (
          <section className="mt-6 space-y-4">
            <div className="flex flex-wrap gap-2">
              {(['KROMO', 'NGOKO', 'INDO'] as const).map((k) => (
                <div
                  key={k}
                  className="inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-extrabold shadow-sm"
                  style={{ backgroundColor: LANG_META[k].color, color: LANG_META[k].textColor }}
                >
                  <span>[{k}]</span>
                  <span className="rounded-full bg-black/10 px-2 py-0.5 text-[10px]">
                    {meeting.notulen.statistikBahasa[k]} segmen
                  </span>
                </div>
              ))}
            </div>

            {meeting.segments.map((seg) => {
              const meta = LANG_META[seg.tag];
              return (
                <article
                  key={seg.id}
                  className="rounded-3xl border border-black/[0.06] bg-white p-4 shadow-clay sm:p-5"
                >
                  <div className="flex items-start gap-3">
                    <img
                      src={AVATAR_MAP[seg.avatarKey] ?? AVATAR_MAP.molly}
                      alt={seg.speaker}
                      className="h-11 w-11 shrink-0 rounded-full border-2 border-[#FEFAE0] object-cover shadow-sm"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <h3 className="font-display text-base font-bold text-[#0A0A0A]">
                            {seg.speaker}
                          </h3>
                          <span
                            className="rounded-full px-2.5 py-0.5 text-[10px] font-extrabold"
                            style={{ backgroundColor: meta.color, color: meta.textColor }}
                          >
                            [{seg.tag}]
                          </span>
                        </div>
                        <span className="font-mono text-[11px] font-semibold text-black/45">
                          {seg.timestamp}
                        </span>
                      </div>
                      <p className="mt-2 text-sm font-bold leading-relaxed text-[#0A0A0A]">
                        {seg.text}
                      </p>
                      {seg.translationIndo && seg.tag !== 'INDO' && (
                        <p className="mt-2 rounded-2xl bg-[#FAF8F2] px-3 py-2 text-xs font-medium text-black/70">
                          <strong className="font-bold text-[#0A0A0A]">Terjemahan baku:</strong>{' '}
                          {seg.translationIndo}
                        </p>
                      )}
                      {seg.matchedWords.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {seg.matchedWords.map((w) => (
                            <span
                              key={w}
                              className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                              style={{ backgroundColor: `${meta.color}40`, color: meta.textColor }}
                            >
                              #{w}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
        )}

        {/* TAB 2: Notulen Rapi (Adaptive: Clean Modern vs Optional Editable Kop Surat!) */}
        {tab === 'notulen' && (
          <section className="print-only-sheet mt-6 rounded-[32px] border border-black/10 bg-white p-6 shadow-clay sm:p-8">
            {activeTemplate === 'instansi' && (
              <div className="mb-5 border-b-[3px] border-double border-[#0A0A0A] pb-4 text-center">
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-black/65">
                  {kop.subJudul}
                </p>
                <p className="text-base font-extrabold uppercase tracking-[0.08em] text-[#0A0A0A]">
                  {kop.namaOrganisasi}
                </p>
                <p className="mt-1 text-[11px] font-medium text-black/60">{kop.alamat}</p>
              </div>
            )}

            <div className={activeTemplate === 'instansi' ? 'text-center' : 'text-left'}>
              <span
                className="inline-block rounded-full px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider"
                style={{ backgroundColor: tplMeta.color, color: tplMeta.fg }}
              >
                {tplMeta.badge}
              </span>
              <h2 className="mt-2 font-display text-2xl font-bold leading-tight text-[#0A0A0A]">
                {meeting.notulen.judul}
              </h2>
              {activeTemplate === 'instansi' && meeting.notulen.nomorSurat && (
                <p className="mt-1 font-mono text-xs text-black/55">
                  Nomor: {meeting.notulen.nomorSurat}
                </p>
              )}
            </div>

            {/* Metadata grid */}
            <dl className="mt-5 grid grid-cols-1 gap-3 rounded-2xl bg-[#FAF8F2] p-4 text-xs sm:grid-cols-2">
              <div>
                <dt className="font-bold uppercase tracking-wide text-black/45">Hari / Tanggal</dt>
                <dd className="mt-0.5 font-bold text-[#0A0A0A]">{meeting.notulen.tanggal}</dd>
              </div>
              <div>
                <dt className="font-bold uppercase tracking-wide text-black/45">Tempat / Media</dt>
                <dd className="mt-0.5 font-bold text-[#0A0A0A]">{meeting.notulen.lokasi}</dd>
              </div>
            </dl>

            <div className="mt-6">
              <h3 className="font-display text-lg font-bold text-[#0A0A0A]">Ringkasan Pembahasan</h3>
              <p className="mt-1.5 text-sm font-medium leading-relaxed text-black/75">
                {meeting.notulen.ringkasan}
              </p>
            </div>

            <div className="mt-6">
              <h3 className="font-display text-lg font-bold text-[#0A0A0A]">Peserta</h3>
              <div className="mt-2 flex flex-wrap gap-2">
                {meeting.notulen.peserta.map((person) => (
                  <span
                    key={person}
                    className="rounded-full border border-black/10 bg-[#FAF8F2] px-3 py-1 text-xs font-bold text-[#0A0A0A]"
                  >
                    {person}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-6">
              <h3 className="font-display text-lg font-bold text-[#0A0A0A]">Keputusan &amp; Poin Utama</h3>
              <ol className="mt-2 list-decimal space-y-2 pl-5 text-sm font-medium text-black/80">
                {meeting.notulen.keputusan.map((k, idx) => (
                  <li key={idx} className="leading-relaxed">
                    {k}
                  </li>
                ))}
              </ol>
            </div>

            <div className="mt-6">
              <h3 className="font-display text-lg font-bold text-[#0A0A0A]">To-Do / Tindak Lanjut</h3>
              <div className="mt-2 space-y-2.5">
                {meeting.notulen.todoList.map((todo) => (
                  <button
                    key={todo.id}
                    type="button"
                    onClick={() => toggleTodo(todo.id)}
                    className={`flex w-full items-start gap-3 rounded-2xl border p-3.5 text-left transition ${
                      todo.done
                        ? 'border-[#6BCB77]/50 bg-[#6BCB77]/15'
                        : 'border-black/10 bg-[#FAF8F2] hover:bg-[#EFEBE1]'
                    }`}
                  >
                    {todo.done ? (
                      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#2D6A4F]" />
                    ) : (
                      <Circle className="mt-0.5 h-5 w-5 shrink-0 text-black/30" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-sm font-bold ${
                          todo.done ? 'line-through text-black/50' : 'text-[#0A0A0A]'
                        }`}
                      >
                        {todo.task}
                      </p>
                      <p className="mt-0.5 text-[11px] font-semibold text-black/50">
                        PIC: {todo.owner} • Target: {todo.due}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {activeTemplate === 'instansi' && (
              <div className="mt-10 flex justify-between text-xs text-black/80">
                <div>
                  <p>Mengetahui,</p>
                  <p className="font-bold">{kop.penandatanganLabel || 'Pimpinan'}</p>
                  <div className="h-14" />
                  <p className="font-bold underline">
                    {kop.penandatanganNama ? kop.penandatanganNama : '( ______________________ )'}
                  </p>
                </div>
                <div className="text-right">
                  <p>{meeting.notulen.tanggal}</p>
                  <p className="font-bold">Notulis</p>
                  <div className="h-14" />
                  <p className="font-bold underline">
                    {kop.notulisNama ? kop.notulisNama : '( ______________________ )'}
                  </p>
                </div>
              </div>
            )}
          </section>
        )}
      </div>

      <FloatingNav />
    </main>
  );
}
