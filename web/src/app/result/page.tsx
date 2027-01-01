'use client';

import { useEffect, useMemo, useState } from 'react';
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
  UserCheck,
  Trash2,
  Plus,
} from 'lucide-react';
import {
  buildOfflineNotulen,
  DEFAULT_KOP_SURAT,
  getInitials,
  getSpeakerColor,
  glossToIndoBaku,
  LANG_META,
  SEED_MEETINGS,
  type KopSuratConfig,
  type LangTag,
  type MeetingRecord,
  type NotulenTemplate,
} from '@noiz/shared';
import { FloatingNav } from '@/components/FloatingNav';
import { InitialBadge } from '@/components/InitialBadge';

const TEMPLATE_LABELS: Record<NotulenTemplate, { label: string; badge: string; color: string; fg: string }> = {
  umum: { label: 'Umum / Kerja', badge: 'Ringkasan Rapat', color: '#FFE66D', fg: '#2B2300' },
  komunitas: { label: 'Komunitas', badge: 'Catatan Komunitas', color: '#4D96FF', fg: '#0A1E3D' },
  instansi: { label: 'Instansi / Kop Surat', badge: 'Notulen Resmi', color: '#6BCB77', fg: '#0C2B14' },
};

export default function ResultPage() {
  const [tab, setTab] = useState<'crosscheck' | 'transkrip' | 'notulen'>('notulen');
  const [meeting, setMeeting] = useState<MeetingRecord>(SEED_MEETINGS[0]);
  const [copiedWa, setCopiedWa] = useState(false);
  const [showKopEditor, setShowKopEditor] = useState(false);
  const [finalizedToast, setFinalizedToast] = useState(false);

  const activeTemplate: NotulenTemplate = meeting.notulen.template ?? 'umum';
  const kop: KopSuratConfig = meeting.notulen.kopSurat ?? DEFAULT_KOP_SURAT;
  const tplMeta = TEMPLATE_LABELS[activeTemplate];

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const reqTab = params.get('tab');
    if (reqTab === 'crosscheck' || reqTab === 'transkrip' || reqTab === 'notulen') {
      setTab(reqTab);
    }
    try {
      const saved = sessionStorage.getItem('noiz_last_meeting');
      if (saved) {
        const parsed = JSON.parse(saved) as MeetingRecord;
        if (parsed?.notulen && Array.isArray(parsed?.segments)) {
          setMeeting(parsed);
          if (!reqTab && parsed.notulen.crosschecked === false) {
            setTab('crosscheck');
          }
        }
      }
    } catch {
      // keep seed meeting
    }
  }, []);

  // Derive unique speaker slots from current segments
  const speakerSlots = useMemo(() => {
    const map = new Map<string, string>();
    for (const seg of meeting.segments) {
      const key = seg.speakerId || seg.speaker;
      if (!map.has(key)) map.set(key, seg.speaker);
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [meeting.segments]);

  const persistLocal = (next: MeetingRecord) => {
    setMeeting(next);
    try {
      sessionStorage.setItem('noiz_last_meeting', JSON.stringify(next));
    } catch {
      // ignore storage quota
    }
  };

  // Rename a speaker slot across ALL segments, Peserta list, and To-Do owners simultaneously!
  const renameSpeakerSlot = (slotId: string, oldName: string, newName: string) => {
    const nextSegments = meeting.segments.map((seg) =>
      (seg.speakerId || seg.speaker) === slotId ? { ...seg, speaker: newName } : seg
    );
    const nextPeserta = Array.from(new Set(nextSegments.map((s) => s.speaker.trim() || 'Pembicara')));
    const nextTodos = meeting.notulen.todoList.map((t) =>
      t.owner === oldName ? { ...t, owner: newName } : t
    );
    persistLocal({
      ...meeting,
      segments: nextSegments,
      notulen: {
        ...meeting.notulen,
        peserta: nextPeserta,
        todoList: nextTodos,
        crosschecked: false,
      },
    });
  };

  const addNewSpeakerSlot = () => {
    const idx = speakerSlots.length + 1;
    const newId = `speaker-${idx}`;
    const label = `Pembicara ${idx}`;
    if (meeting.segments.length === 0) return;
    // Just add a hint segment user can edit or reassign
    persistLocal({
      ...meeting,
      segments: [
        ...meeting.segments,
        {
          id: `seg-add-${Date.now()}`,
          speakerId: newId,
          speaker: label,
          timestamp: meeting.duration,
          text: '(Tulis kalimat pembicara baru di sini...)',
          tag: 'INDO',
          matchedWords: [],
          translationIndo: '',
          verified: false,
        },
      ],
    });
  };

  const updateSegmentText = (segId: string, text: string) => {
    const nextSegments = meeting.segments.map((seg) =>
      seg.id === segId
        ? { ...seg, text, translationIndo: glossToIndoBaku(text), verified: true }
        : seg
    );
    persistLocal({ ...meeting, segments: nextSegments });
  };

  const updateSegmentTag = (segId: string, tag: LangTag) => {
    const nextSegments = meeting.segments.map((seg) =>
      seg.id === segId ? { ...seg, tag, verified: true } : seg
    );
    persistLocal({
      ...meeting,
      segments: nextSegments,
      notulen: {
        ...meeting.notulen,
        statistikBahasa: {
          KROMO: nextSegments.filter((s) => s.tag === 'KROMO').length,
          NGOKO: nextSegments.filter((s) => s.tag === 'NGOKO').length,
          INDO: nextSegments.filter((s) => s.tag === 'INDO').length,
        },
      },
    });
  };

  const assignSegmentSpeaker = (segId: string, slotId: string) => {
    const target = speakerSlots.find((s) => s.id === slotId);
    if (!target) return;
    const nextSegments = meeting.segments.map((seg) =>
      seg.id === segId
        ? { ...seg, speakerId: target.id, speaker: target.name, verified: true }
        : seg
    );
    persistLocal({ ...meeting, segments: nextSegments });
  };

  const deleteSegment = (segId: string) => {
    persistLocal({
      ...meeting,
      segments: meeting.segments.filter((s) => s.id !== segId),
    });
  };

  const finalizeCrosscheck = () => {
    const cleanSegments = meeting.segments.map((s) => ({
      ...s,
      speaker: s.speaker.trim() || 'Pembicara',
      verified: true,
    }));
    const rebuilt = buildOfflineNotulen(meeting.notulen.judul, cleanSegments, {
      date: meeting.notulen.tanggal,
      location: meeting.notulen.lokasi,
      template: activeTemplate,
      kopSurat: kop,
    });
    persistLocal({
      ...meeting,
      segments: cleanSegments,
      notulen: {
        ...rebuilt,
        crosschecked: true,
      },
    });
    setTab('notulen');
    setFinalizedToast(true);
    setTimeout(() => setFinalizedToast(false), 3000);
  };

  const setTemplate = (next: NotulenTemplate) => {
    persistLocal({
      ...meeting,
      notulen: {
        ...meeting.notulen,
        template: next,
        nomorSurat: next === 'instansi' ? meeting.notulen.nomorSurat || '005 / 001 / 2027' : undefined,
      },
    });
    if (next === 'instansi') setShowKopEditor(true);
  };

  const updateKopField = (key: keyof KopSuratConfig, value: string) => {
    persistLocal({
      ...meeting,
      notulen: {
        ...meeting.notulen,
        kopSurat: {
          ...(meeting.notulen.kopSurat ?? DEFAULT_KOP_SURAT),
          [key]: value,
        },
      },
    });
  };

  const toggleTodo = (id: string) => {
    persistLocal({
      ...meeting,
      notulen: {
        ...meeting.notulen,
        todoList: meeting.notulen.todoList.map((t) =>
          t.id === id ? { ...t, done: !t.done } : t
        ),
      },
    });
  };

  const handleShareWhatsApp = () => {
    const n = meeting.notulen;
    const headerTitle =
      activeTemplate === 'instansi'
        ? `*NOTULEN RESMI — ${kop.namaOrganisasi}*`
        : `*NOTULEN RAPAT — NOIZ*`;
    const msg = [
      headerTitle,
      `_${n.judul}_`,
      `Tanggal: ${n.tanggal}`,
      `Lokasi: ${n.lokasi}`,
      `Peserta: ${n.peserta.join(', ')}`,
      ``,
      `*Keputusan:*`,
      ...n.keputusan.map((k, i) => `${i + 1}. ${k}`),
      ``,
      `*To-Do List:*`,
      ...n.todoList.map((t) => `${t.done ? '✅' : '⬜'} ${t.task} (${t.owner})`),
      ``,
      `_Dibuat oleh NOIZ — noiz.vercel.app_`,
    ].join('\n');

    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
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
              <div className="flex items-center gap-2">
                <h1 className="font-display text-[28px] font-bold leading-none text-[#0A0A0A] sm:text-[34px]">
                  Hasil Notulen
                </h1>
                {meeting.notulen.crosschecked && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#6BCB77]/30 px-2.5 py-0.5 text-[10px] font-extrabold text-[#124B1D]">
                    <Check className="h-3 w-3" /> Final
                  </span>
                )}
              </div>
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

        {finalizedToast && (
          <div className="no-print mt-4 flex items-center gap-2 rounded-2xl bg-[#6BCB77] px-4 py-3 text-xs font-extrabold text-[#0C2B14] shadow-sm">
            <CheckCircle2 className="h-4 w-4" />
            Crosscheck selesai! Nama pembicara, inisial, peserta &amp; notulen sudah difinalkan.
          </div>
        )}

        {/* Export Bar */}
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

        {/* 3 Tabs Switcher: Crosscheck | Transkrip Asli | Notulen Rapi */}
        <div className="no-print mt-5 flex rounded-full border border-black/10 bg-white/90 p-1.5 shadow-sm">
          <button
            type="button"
            onClick={() => setTab('crosscheck')}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-full py-2.5 text-[11px] font-extrabold transition sm:text-xs ${
              tab === 'crosscheck'
                ? 'bg-[#FF6B9D] text-[#2B0D17] shadow-sm'
                : 'text-black/55 hover:text-[#0A0A0A]'
            }`}
          >
            <UserCheck className="h-3.5 w-3.5" />
            Crosscheck
          </button>
          <button
            type="button"
            onClick={() => setTab('transkrip')}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-full py-2.5 text-[11px] font-extrabold transition sm:text-xs ${
              tab === 'transkrip'
                ? 'bg-[#0A0A0A] text-white shadow-sm'
                : 'text-black/55 hover:text-[#0A0A0A]'
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            Transkrip
          </button>
          <button
            type="button"
            onClick={() => setTab('notulen')}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-full py-2.5 text-[11px] font-extrabold transition sm:text-xs ${
              tab === 'notulen'
                ? 'bg-[#0A0A0A] text-white shadow-sm'
                : 'text-black/55 hover:text-[#0A0A0A]'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 text-[#FFE66D]" />
            Notulen Rapi
          </button>
        </div>

        {/* TAB 1: MODE CROSSCHECK (Rename P1/P2 -> Real Name, Edit Text, Override Tag, Finalize) */}
        {tab === 'crosscheck' && (
          <section className="no-print mt-5 space-y-4">
            {/* Speaker Name Mapping Box */}
            <div className="rounded-3xl border border-black/10 bg-[#FEFAE0] p-5 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0A0A0A]">
                    Ganti Inisial → Nama Asli
                  </h2>
                  <p className="text-xs font-medium text-black/60">
                    Ubah sekali di sini, semua baris dialog &amp; inisial langsung ikut berubah.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={addNewSpeakerSlot}
                  className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-[11px] font-extrabold text-[#0A0A0A] shadow-sm hover:bg-[#EFEBE1]"
                >
                  <Plus className="h-3 w-3" /> Pembicara
                </button>
              </div>

              <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                {speakerSlots.map((slot) => {
                  const col = getSpeakerColor(slot.id);
                  return (
                    <div
                      key={slot.id}
                      className="flex items-center gap-2.5 rounded-2xl border border-black/10 bg-white p-2"
                    >
                      <InitialBadge
                        name={slot.name}
                        bg={col.bg}
                        textColor={col.text}
                        size="sm"
                      />
                      <input
                        type="text"
                        value={slot.name}
                        onChange={(e) => renameSpeakerSlot(slot.id, slot.name, e.target.value)}
                        placeholder="Ketik nama asli..."
                        className="min-w-0 flex-1 bg-transparent text-sm font-bold text-[#0A0A0A] outline-none"
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Editable Segment Cards */}
            {meeting.segments.map((seg) => {
              const col = getSpeakerColor(seg.speakerId || seg.speaker);
              return (
                <article
                  key={seg.id}
                  className="rounded-3xl border border-black/[0.08] bg-white p-4 shadow-clay"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <InitialBadge
                        name={seg.speaker}
                        bg={col.bg}
                        textColor={col.text}
                        size="sm"
                      />
                      <select
                        value={seg.speakerId || seg.speaker}
                        onChange={(e) => assignSegmentSpeaker(seg.id, e.target.value)}
                        aria-label="Pilih pembicara"
                        className="rounded-full border border-black/10 bg-[#FAF8F2] px-2.5 py-1 text-xs font-bold text-[#0A0A0A] outline-none"
                      >
                        {speakerSlots.map((sl) => (
                          <option key={sl.id} value={sl.id}>
                            {getInitials(sl.name)} • {sl.name}
                          </option>
                        ))}
                      </select>

                      <div className="flex gap-1">
                        {(['KROMO', 'NGOKO', 'INDO'] as const).map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => updateSegmentTag(seg.id, t)}
                            className={`rounded-full px-2 py-0.5 text-[9px] font-extrabold transition ${
                              seg.tag === t ? 'ring-2 ring-[#0A0A0A]' : 'opacity-45 hover:opacity-100'
                            }`}
                            style={{ backgroundColor: LANG_META[t].color, color: LANG_META[t].textColor }}
                          >
                            {t}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] font-semibold text-black/45">
                        {seg.timestamp}
                      </span>
                      <button
                        type="button"
                        onClick={() => deleteSegment(seg.id)}
                        aria-label="Hapus baris"
                        className="rounded-full p-1 text-black/35 hover:bg-red-50 hover:text-red-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <textarea
                    rows={2}
                    value={seg.text}
                    onChange={(e) => updateSegmentText(seg.id, e.target.value)}
                    className="mt-2.5 w-full resize-none rounded-2xl border border-black/10 bg-[#FAF8F2] p-3 text-sm font-semibold leading-relaxed text-[#0A0A0A] outline-none focus:border-[#0A0A0A]"
                  />
                </article>
              );
            })}

            <button
              type="button"
              onClick={finalizeCrosscheck}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#0A0A0A] py-4 text-sm font-extrabold text-[#FFE66D] shadow-clay transition hover:scale-[1.01] active:scale-[0.99]"
            >
              <CheckCircle2 className="h-5 w-5" />
              Fix &amp; Finalkan Notulen
            </button>
          </section>
        )}

        {/* TAB 2: Transkrip Asli */}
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
              const col = getSpeakerColor(seg.speakerId || seg.speaker);
              return (
                <article
                  key={seg.id}
                  className="rounded-3xl border border-black/[0.06] bg-white p-4 shadow-clay sm:p-5"
                >
                  <div className="flex items-start gap-3">
                    <InitialBadge name={seg.speaker} bg={col.bg} textColor={col.text} size="md" />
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
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
        )}

        {/* TAB 3: Notulen Rapi */}
        {tab === 'notulen' && (
          <>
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
                      persistLocal({
                        ...meeting,
                        title: e.target.value,
                        notulen: { ...meeting.notulen, judul: e.target.value },
                      })
                    }
                    placeholder="Judul rapat"
                    className="rounded-xl border border-black/15 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-[#0A0A0A]"
                  />
                  <input
                    type="text"
                    value={meeting.notulen.lokasi}
                    onChange={(e) =>
                      persistLocal({
                        ...meeting,
                        location: e.target.value,
                        notulen: { ...meeting.notulen, lokasi: e.target.value },
                      })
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
                        placeholder="Subjudul / Divisi"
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
                      className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-[#FAF8F2] py-1 pl-1 pr-3 text-xs font-bold text-[#0A0A0A]"
                    >
                      <InitialBadge name={person} size="xs" />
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
                      {kop.penandatanganNama || '( ______________________ )'}
                    </p>
                  </div>
                  <div className="text-right">
                    <p>{meeting.notulen.tanggal}</p>
                    <p className="font-bold">Notulis</p>
                    <div className="h-14" />
                    <p className="font-bold underline">
                      {kop.notulisNama || '( ______________________ )'}
                    </p>
                  </div>
                </div>
              )}
            </section>
          </>
        )}
      </div>

      <FloatingNav />
    </main>
  );
}
